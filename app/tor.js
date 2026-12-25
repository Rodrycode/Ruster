'use strict';
// Las ventanas privadas con Tor. El programa es el oficial del Tor Project: se baja la primera vez y solo se usa si su huella es la que se firmó.
// Si Tor no está listo o se cae, estas ventanas se quedan sin red: nunca salen por la conexión normal.
const { app, session } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  crypto = require('crypto'),
  { spawn } = require('child_process');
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
function abreTar(b, dir) {
  const d = require('zlib').gunzipSync(b),
    txt = (o, n) => d.toString('utf8', o, o + n).replace(/\0.*$/s, '');
  for (let o = 0; o + 512 <= d.length && d[o];) {
    const n = (txt(o + 345, 155) ? txt(o + 345, 155) + '/' : '') + txt(o, 100),
      tam = parseInt(txt(o + 124, 12), 8) || 0,
      tipo = d[o + 156],
      f = path.resolve(dir, n);
    o += 512;
    if (/^(\.\/)?(tor|data)\//.test(n) && f.startsWith(path.resolve(dir) + path.sep)) {
      if (tipo === 53) fs.mkdirSync(f, { recursive: true });
      else if (tipo === 48 || !tipo) {
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, d.subarray(o, o + tam));
      }
    }
    o += Math.ceil(tam / 512) * 512;
  }
}
async function programa() {
  const h = HUELLAS[process.platform + '-' + process.arch];
  if (!h) throw Error('No hay Tor para este equipo');
  const dir = path.join(base(), VERSION),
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
      const r = await session.defaultSession.fetch(u + VERSION + '/' + f, {
        credentials: 'omit',
        signal: AbortSignal.timeout(180000),
      });
      if (!r.ok) throw Error('respuesta ' + r.status);
      const x = Buffer.from(await r.arrayBuffer());
      if (crypto.createHash('sha256').update(x).digest('hex') !== h[1]) throw Error('la huella no coincide');
      b = x;
      break;
    } catch (e) {
      mal = e.message;
    }
  }
  if (!b) throw Error('No se ha podido bajar Tor: ' + mal);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const t = path.join(dir, 'tor.tar.gz');
  fs.writeFileSync(t, b);
  if (process.platform === 'win32') abreTar(b, dir);
  else
    await new Promise((s, n) => {
      const p = spawn('tar', ['-xzf', t, '-C', dir, 'tor', 'data']);
      p.on('error', n);
      p.on('exit', c => (c ? n(Error('No se ha podido abrir el paquete de Tor')) : s()));
    });
  fs.rmSync(t);
  fs.writeFileSync(path.join(dir, 'listo'), '');
  return exe;
}
/// Si el usuario tiene un proxy puesto, Tor sale por él.
function porProxy() {
  const p = require('./proxy'),
    u = p.descargas();
  if (!u) return p.fijo() ? null : [];
  const [, t, d] = /^(\w+):\/\/(.+)$/.exec(u);
  return t === 'http'
    ? ['--HTTPSProxy', d]
    : t === 'socks5h'
      ? ['--Socks5Proxy', d]
      : t === 'socks4a'
        ? ['--Socks4Proxy', d]
        : null;
}
async function lanza() {
  const exe = await programa(),
    px = porProxy();
  if (!px) throw Error('Tor no puede salir por el proxy que tienes puesto');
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
        ...px,
      ],
      { env, stdio: ['ignore', 'pipe', 'ignore'] },
    ));
    let resto = '',
      visto = 0,
      ultimo = '';
    const reloj = setTimeout(() => {
      p.kill();
      n(Error('Tor no ha conseguido conectar'));
    }, 120000);
    p.stdout.on('data', b => {
      const l = (resto + b).split('\n');
      resto = l.pop();
      for (const x of l) {
        let m = /Opened Socks listener connection \(ready\) on 127\.0\.0\.1:(\d+)/.exec(x);
        if (m) visto = +m[1];
        if (/\[(err|warn)\]/.test(x)) ultimo = x.replace(/^.*?\] /, '');
        m = /Bootstrapped (\d+)%/.exec(x);
        if (m && m[1] !== '100') di(m[1] + ' %');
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
      if (proc !== p) return;
      proc = null;
      puerto = 0;
      arranque = null;
      di('');
      reparte();
      n(Error('Tor se ha cerrado' + (ultimo ? ': ' + ultimo : '')));
    });
  });
}
/// Prepara una sesión de Tor: lo primero, cortarle la salida normal.
async function aplica(ses) {
  sesiones.add(ses);
  await ses.setProxy(regla());
}
const listo = () =>
  (arranque ||= lanza().catch(e => {
    arranque = null;
    di('mal');
    throw e;
  }));
/// Al cerrar la última ventana de Tor se apaga, y la siguiente sale por otro sitio.
function suelta(ses) {
  sesiones.delete(ses);
  if (!sesiones.size) para();
}
function para() {
  const p = proc;
  proc = null;
  puerto = 0;
  arranque = null;
  estado = '';
  p?.kill();
}
module.exports = {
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
