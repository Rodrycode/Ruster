'use strict';
// Las ventanas privadas con Tor. El programa es el oficial del Tor Project: se baja la primera vez y solo se usa si su huella es la que se firmó.
// Si Tor no está listo o se cae, estas ventanas se quedan sin red: nunca salen por la conexión normal.
const { app } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  { spawn } = require('child_process'),
  { cifra } = require('./https'),
  { t } = require('../i18n'),
  PP = require('../profiles/profiles'),
  { conCalma } = require('../profiles/locks');
const VERSION = '16.0.4',
  HUELLAS = {
    'linux-x64': ['linux-x86_64', 'a5ac5838df392c793e98170ff86b4de01d85e9ac11a6471e5c8b6b60c83fc6c7'],
    'linux-arm64': ['linux-aarch64', 'e0d3c391e5e94a9052e2a88c3d37548923b6f4a1b6011645d399a0ee7932ce98'],
    'darwin-arm64': ['macos-aarch64', 'cad68d130daeaa24a10a6dd3c42174f5c20cbc0a91e84a9e0a88422fafebf0c8'],
    'darwin-x64': ['macos-x86_64', 'ef8d2b4e251b4649816caccac4b1006c0b44aa1d61ee7f08f3e10bb7724a6fd0'],
    'win32-x64': ['windows-x86_64', 'a604c095282582fb7a466a47c945715f0ea148cbe8bbfe71a070970c702dbbd9'],
  };
const base = () => path.join(app.getPath('userData'), 'tor'),
  PREFIJO = 'privada-tor-',
  es = s => String(s || '').startsWith(PREFIJO),
  sesiones = new Set();
const MUERTO = 'socks5://127.0.0.1:1'; // Mientras no hay Tor, a ningún sitio.
let proc = null,
  puerto = 0,
  arranque = null,
  pais = '', // Por dónde se sale, si se ha elegido (countries.js).
  estado = '',
  avisa = () => {};
const di = t => {
  if (estado !== t) {
    estado = t;
    avisa();
  }
};
const regla = () => ({
  mode: 'fixed_servers',
  proxyRules: puerto ? `socks5://127.0.0.1:${puerto}` : MUERTO,
  proxyBypassRules: '<-loopback>',
});
const reparte = () =>
  Promise.all(
    [...sesiones].map(s =>
      s
        .setProxy(regla())
        .then(() => s.closeAllConnections())
        .catch(() => {}),
    ),
  );

/// Saca «tor» y «data» del paquete, ya con su huella comprobada. Windows 7 no trae el programa tar.
function abreTar(b, dir, cuales = /^(\.\/)?(tor|data)\//) {
  const d = require('zlib').gunzipSync(b),
    txt = (o, n) => d.toString('utf8', o, o + n).replace(/\0.*$/s, '');
  for (let o = 0; o + 512 <= d.length && d[o];) {
    const n = (txt(o + 345, 155) ? txt(o + 345, 155) + '/' : '') + txt(o, 100),
      tam = parseInt(txt(o + 124, 12), 8) || 0,
      tipo = d[o + 156],
      f = path.resolve(dir, n);
    o += 512;
    if (cuales.test(n) && f.startsWith(path.resolve(dir) + path.sep)) {
      if (tipo === 53) fs.mkdirSync(f, { recursive: true });
      else if (tipo === 48 || !tipo) {
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, d.subarray(o, o + tam));
      }
    }
    o += Math.ceil(tam / 512) * 512;
  }
}
let trayendo = null;
/// Las ventanas y la comprobación de países pueden pedirlo a la vez: se baja una sola.
const programa = () =>
  (trayendo ||= conCalma(path.join(PP.raiz(), 'tor', 'candado'), trae).finally(() => (trayendo = null)));
async function trae() {
  const h = HUELLAS[process.platform + '-' + process.arch];
  if (!h) throw Error(t('tor.noHay'));
  // Lo que se baja, uno para todos los perfiles. Los datos de cada Tor, en el suyo.
  const dir = path.join(PP.raiz(), 'tor', VERSION),
    exe = path.join(dir, 'tor', process.platform === 'win32' ? 'tor.exe' : 'tor');
  if (fs.existsSync(path.join(dir, 'listo'))) return exe;
  di('bajando');
  const f = `tor-expert-bundle-${h[0]}-${VERSION}.tar.gz`;
  let b = null,
    mal = '';
  for (const u of [
    'https://dist.torproject.org/torbrowser/',
    'https://archive.torproject.org/tor-package-archive/torbrowser/',
  ]) {
    try {
      const r = await (
        await require('./proxy').directa()
      ).fetch(u + VERSION + '/' + f, {
        credentials: 'omit',
        signal: AbortSignal.timeout(180000),
      });
      if (!r.ok) throw Error(t('tor.respuesta', { codigo: r.status }));
      const x = Buffer.from(await r.arrayBuffer());
      if (crypto.createHash('sha256').update(x).digest('hex') !== h[1]) throw Error(t('tor.huella'));
      b = x;
      break;
    } catch (e) {
      mal = e.message;
    }
  }
  if (!b) throw Error(t('tor.noBajado', { motivo: mal }));
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const paquete = path.join(dir, 'tor.tar.gz');
  fs.writeFileSync(paquete, b);
  if (process.platform === 'win32') abreTar(b, dir);
  else
    await new Promise((s, n) => {
      const p = spawn('tar', ['-xzf', paquete, '-C', dir, 'tor', 'data']);
      p.on('error', n);
      p.on('exit', c => (c ? n(Error(t('tor.noAbierto'))) : s()));
    });
  fs.rmSync(paquete);
  fs.writeFileSync(path.join(dir, 'listo'), '');
  return exe;
}
/// Si el usuario tiene un proxy puesto, Tor sale por él.
function porProxy() {
  const p = require('./proxy'),
    u = p.delUsuario();
  if (!u) return p.fijoUsuario() ? null : [];
  const [, t, d] = /^(\w+):\/\/(.+)$/.exec(u);
  return t === 'http'
    ? ['--HTTPSProxy', d]
    : t === 'socks5h'
      ? ['--Socks5Proxy', d]
      : t === 'socks4a'
        ? ['--Socks4Proxy', d]
        : null;
}
/// Dónde está cada dirección, para poder elegir país.
const mapas = exe => {
  const d = path.join(path.dirname(exe), '../data');
  return ['--GeoIPFile', path.join(d, 'geoip'), '--GeoIPv6File', path.join(d, 'geoip6')];
};
/// A veces no pasa del principio: insiste con el mismo punto de entrada, que tiene guardado y no contesta, y al volver a abrirlo sigue igual.
/// Entonces se cierra, se olvida y se prueba con otro. En las ventanas con Tor no: cambiar de entrada a menudo quita anonimato.
const mandos = { atasco: 20000, veces: 3 };
/// Otro Tor, que no tiene nada que ver con el de las ventanas: el que comprueba países y el de la VPN. Cada uno, en su carpeta.
async function aparte(carpeta, args, avisos = {}) {
  for (let vez = 1; ; vez++)
    try {
      return await abre(carpeta, args, avisos, vez < mandos.veces);
    } catch (e) {
      if (!e.atasco) throw e;
      fs.rmSync(path.join(base(), carpeta, 'state'), { force: true });
    }
}
async function abre(carpeta, args, { va = () => {}, nace = () => {} }, puedeOtra) {
  const exe = await programa(),
    px = porProxy();
  if (!px) throw Error(t('tor.porProxy'));
  const datos = path.join(base(), carpeta),
    vacio = path.join(datos, 'torrc');
  fs.mkdirSync(datos, { recursive: true, mode: 0o700 });
  fs.writeFileSync(vacio, '');
  const env = { ...process.env },
    conMando = args.includes('--ControlPort');
  if (process.platform === 'linux') env.LD_LIBRARY_PATH = path.dirname(exe);
  const p = spawn(
    exe,
    [
      ...['-f', vacio, '--defaults-torrc', vacio, '--DataDirectory', datos, '--ClientOnly', '1', '--SafeLogging', '1'],
      ...['--SocksPort', '127.0.0.1:auto', '--Log', 'notice stdout'],
      ...['--__OwningControllerProcess', String(process.pid)],
      ...mapas(exe),
      ...args,
      ...px,
    ],
    { env, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true },
  );
  nace(p);
  return new Promise((si, no) => {
    let dicho = '',
      hecho = false,
      cerrando = false;
    const mal = e => {
        clearTimeout(reloj);
        clearTimeout(parado);
        if (cerrando) return;
        p.kill();
        no(e);
      },
      // Se espera a que se cierre: al salir guarda otra vez lo que se quiere olvidar.
      parado = puedeOtra
        ? setTimeout(() => {
            cerrando = true;
            clearTimeout(reloj);
            const ya = () => no(Object.assign(Error(t('tor.atascado')), { atasco: true }));
            p.once('exit', ya);
            p.kill();
            setTimeout(() => p.kill('SIGKILL'), 2000).unref();
          }, mandos.atasco)
        : null,
      reloj = setTimeout(mal, 120000, Error(t('tor.noConecta')));
    p.on('error', mal);
    p.on('exit', () => mal(Error(t('tor.cerrado'))));
    p.stdout.on('data', x => {
      if (hecho) return; // Se sigue leyendo, para que no se quede parado, pero ya no hace falta.
      dicho += x;
      const puerto = q =>
          +new RegExp(`Opened ${q} listener connection \\(ready\\) on 127\\.0\\.0\\.1:(\\d+)`).exec(dicho)?.[1], // Sin traducir.
        socks = puerto('Socks'), // Sin traducir: así lo escribe Tor.
        mando = conMando ? puerto('Control') : 0, // Sin traducir.
        n = [...dicho.matchAll(/Bootstrapped (\d+)%/g)].at(-1)?.[1];
      if (n && n !== '100') va(n);
      if (+n > 14) clearTimeout(parado); // Ya ha hablado con alguien: si va despacio, es la conexión.
      if (!socks || (conMando && !mando) || n !== '100') return;
      hecho = true;
      clearTimeout(reloj);
      clearTimeout(parado);
      si({ proceso: p, socks, mando, datos });
    });
  });
}
async function lanza() {
  const exe = await programa(),
    px = porProxy();
  if (!px) throw Error(t('tor.porProxy'));
  const datos = path.join(base(), 'datos');
  fs.mkdirSync(datos, { recursive: true, mode: 0o700 });
  di('0 %');
  await new Promise((s, n) => {
    const env = { ...process.env };
    if (process.platform === 'linux') env.LD_LIBRARY_PATH = path.dirname(exe);
    const vacio = path.join(base(), 'torrc');
    fs.writeFileSync(vacio, '');
    const p = (proc = spawn(
      exe,
      [
        '-f',
        vacio,
        '--defaults-torrc',
        vacio,
        '--DataDirectory',
        datos,
        '--SocksPort',
        '127.0.0.1:auto',
        '--ClientOnly',
        '1',
        '--SafeLogging',
        '1',
        '--Log',
        'notice stdout',
        '--__OwningControllerProcess',
        String(process.pid),
        // Con StrictNodes, si ese país no va no se sale por otro.
        ...(pais ? [...mapas(exe), '--ExitNodes', `{${pais}}`, '--StrictNodes', '1'] : []),
        ...px,
      ],
      { env, stdio: ['ignore', 'pipe', 'ignore'] },
    ));
    let resto = '',
      visto = 0,
      ultimo = '';
    const reloj = setTimeout(() => {
      p.kill();
      n(Error(t('tor.noConecta')));
    }, 120000);
    p.stdout.on('data', b => {
      const l = (resto + b).split('\n');
      resto = l.pop();
      for (const x of l) {
        let m = /Opened Socks listener connection \(ready\) on 127\.0\.0\.1:(\d+)/.exec(x);
        if (m) visto = +m[1];
        if (/\[(err|warn)\]/.test(x)) ultimo = x.replace(/^.*?\] /, '');
        m = /Bootstrapped (\d+)%/.exec(x);
        if (m && m[1] !== '100') di(t('comun.porciento', { n: +m[1] }));
        else if (m && visto) {
          clearTimeout(reloj);
          puerto = visto;
          reparte().then(() => {
            di('listo');
            s();
          });
        }
      }
    });
    p.on('error', e => {
      clearTimeout(reloj);
      n(e);
    });
    p.on('exit', () => {
      clearTimeout(reloj);
      if (proc !== p) return n(Error(t('tor.cerrado')));
      proc = null;
      puerto = 0;
      arranque = null;
      di('');
      reparte();
      n(Error(ultimo ? t('tor.cerradoPor', { motivo: ultimo }) : t('tor.cerrado')));
    });
  });
}
/// Prepara una sesión de Tor: lo primero, cortarle la salida normal.
async function aplica(ses) {
  sesiones.add(ses);
  await ses.setProxy(regla());
}
function listo() {
  if (arranque) return arranque;
  const este = lanza().catch(e => {
    // Se ha cambiado de país mientras arrancaba: quien esperaba a este pasa a esperar al nuevo.
    if (arranque && arranque !== este) return arranque;
    if (arranque === este) {
      arranque = null;
      di('mal');
    }
    throw e;
  });
  return (arranque = este);
}
/// Al cerrar la última ventana de Tor se apaga, y la siguiente sale por otro sitio.
function suelta(ses) {
  sesiones.delete(ses);
  if (sesiones.size) return;
  pais = '';
  sinCifrar.clear();
  cambiadas.clear();
  para();
}
function para() {
  const p = proc;
  proc = null;
  puerto = 0;
  arranque = null;
  estado = '';
  p?.kill();
}
/// Cambia el país de todas las ventanas con Tor. Mientras arranca otra vez se quedan sin red.
async function ponPais(c) {
  if (c === pais) return;
  pais = c;
  await reinicia();
}
/// Tor arranca de nuevo: por otro camino y con otra salida. Mientras tanto, sus ventanas se quedan sin red.
async function reinicia() {
  if (!proc) return; // Aún no ha arrancado: cuando lo haga, ya será con lo nuevo.
  para();
  listo().catch(() => {});
  await reparte();
}
/// Con Tor, lo de «http» lo puede leer y cambiar el último equipo de la cadena: se pide cifrado. Las .onion ya lo van por la propia
/// red. Aquí, las webs que el usuario ha querido abrir sin cifrar, hasta que cierre la última ventana.
const sinCifrar = new Set(),
  cambiadas = new Set(); // Las que se han pedido cifradas sin que la página lo dijera, para explicarlo si fallan.
function cifrada(u) {
  if (!/^(http|ws):/.test(u)) return '';
  const x = new URL(u);
  if (/\.onion$/i.test(x.hostname) || sinCifrar.has(x.host)) return '';
  // Con el puerto de siempre se cambia solo. Con otro no hay forma de saber cuál es el cifrado, y se deja que falle.
  return cifra(u);
}
module.exports = {
  base,
  programa,
  porProxy,
  aparte,
  mandos,
  abreTar,
  ponPais,
  reinicia,
  cifrada,
  sinCifrar,
  cambiadas,
  pais: () => pais,
  es,
  PREFIJO,
  aplica,
  listo,
  suelta,
  para,
  texto: () => estado,
  direccion: () => (puerto ? `socks5h://127.0.0.1:${puerto}` : MUERTO.replace('socks5', 'socks5h')),
  alAvisar: f => {
    avisa = f;
  },
};
