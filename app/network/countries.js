'use strict';
// Navegar desde otro país, gratis y sin cuenta: la red Tor deja elegir por dónde se sale.
// La lista se comprueba de verdad: cada país se prueba, el que no responde se quita y el resto se ordena por lo que tarda.
const fs = require('fs'),
  net = require('net'),
  path = require('path'),
  tls = require('tls'),
  { spawn } = require('child_process'),
  D = require('../storage/data'),
  T = require('./tor');
/// Los que suelen tener salidas de sobra. Los que no respondan no salen en la lista.
const PAISES = {
  nl: 'Países Bajos',
  de: 'Alemania',
  ch: 'Suiza',
  fr: 'Francia',
  lu: 'Luxemburgo',
  at: 'Austria',
  se: 'Suecia',
  no: 'Noruega',
  fi: 'Finlandia',
  dk: 'Dinamarca',
  is: 'Islandia',
  gb: 'Reino Unido',
  es: 'España',
  it: 'Italia',
  pl: 'Polonia',
  cz: 'Chequia',
  ro: 'Rumanía',
  us: 'Estados Unidos',
  ca: 'Canadá',
  jp: 'Japón',
};
const MAXIMO = 10,
  VECES = 3,
  PRUEBA = { host: 'check.torproject.org', ruta: '/api/ip' };

/// Una petición por el proxy de Tor. Con otro usuario cada vez, Tor usa otro circuito. Devuelve lo que ha tardado, o nada si no va.
function pide(puerto, usuario, espera = 9000, { host, ruta } = PRUEBA) {
  return new Promise(si => {
    const t0 = Date.now(),
      s = net.connect(puerto, '127.0.0.1'),
      acaba = x => {
        clearTimeout(reloj);
        s.destroy();
        si(x);
      },
      reloj = setTimeout(acaba, espera, null);
    let paso = 0,
      b = Buffer.alloc(0);
    const u = Buffer.from(usuario),
      h = Buffer.from(host);
    s.on('error', () => acaba(null));
    s.on('close', () => acaba(null));
    s.on('connect', () => s.write(Buffer.from([5, 1, 2])));
    s.on('data', function lee(x) {
      b = Buffer.concat([b, x]);
      if (paso === 0 && b.length >= 2) {
        if (b[1] !== 2) return acaba(null);
        paso = 1;
        b = b.subarray(2);
        s.write(Buffer.concat([Buffer.from([1, u.length]), u, Buffer.from([1, 120])]));
      } else if (paso === 1 && b.length >= 2) {
        if (b[1] !== 0) return acaba(null);
        paso = 2;
        b = b.subarray(2);
        s.write(Buffer.concat([Buffer.from([5, 1, 0, 3, h.length]), h, Buffer.from([443 >> 8, 443 & 255])]));
      } else if (paso === 2 && b.length >= 10) {
        if (b[1] !== 0) return acaba(null);
        paso = 3;
        s.removeListener('data', lee);
        const c = tls.connect({ socket: s, servername: host }, () =>
          c.write(`GET ${ruta} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`),
        );
        let r = '';
        c.on('error', () => acaba(null));
        c.on('data', y => {
          r += y;
          if (/"IsTor"\s*:\s*true/.test(r)) acaba(Date.now() - t0);
        });
        c.on('end', () => acaba(null));
      }
    });
  });
}
/// De lo que ha tardado cada vez a su puesto. Quien falla más de una vez, fuera; un fallo suelto lo baja.
function nota(tiempos) {
  const l = tiempos.filter(x => x > 0).sort((a, b) => a - b),
    fallos = tiempos.length - l.length;
  return fallos > 1 || !l.length ? null : { ms: l[l.length >> 1], fallos };
}
const ordena = l =>
  [...l].sort((a, b) => a.ms * (1 + a.fallos) - b.ms * (1 + b.fallos) || a.pais.localeCompare(b.pais));

/// Un Tor aparte, solo para comprobar: el de las ventanas abiertas no se toca.
async function arranca() {
  const exe = await T.programa(),
    px = T.porProxy();
  if (!px) throw Error('Tor no puede salir por el proxy que tienes puesto');
  const datos = path.join(T.base(), 'comprobar'),
    vacio = path.join(datos, 'torrc');
  fs.mkdirSync(datos, { recursive: true, mode: 0o700 });
  fs.writeFileSync(vacio, '');
  const env = { ...process.env };
  if (process.platform === 'linux') env.LD_LIBRARY_PATH = path.dirname(exe);
  const p = spawn(
    exe,
    [
      ...['-f', vacio, '--defaults-torrc', vacio, '--DataDirectory', datos, '--ClientOnly', '1', '--SafeLogging', '1'],
      ...['--SocksPort', '127.0.0.1:auto', '--ControlPort', '127.0.0.1:auto', '--CookieAuthentication', '1'],
      ...['--Log', 'notice stdout', '--__OwningControllerProcess', String(process.pid)],
      ...T.mapas(exe),
      ...px,
    ],
    { env, stdio: ['ignore', 'pipe', 'ignore'] },
  );
  try {
    const { socks, mando } = await new Promise((si, no) => {
      let t = '';
      const reloj = setTimeout(no, 120000, Error('Tor no ha conseguido conectar'));
      p.on('error', no);
      p.on('exit', () => no(Error('Tor se ha cerrado')));
      p.stdout.on('data', x => {
        t += x;
        const s = /Opened Socks listener connection \(ready\) on 127\.0\.0\.1:(\d+)/.exec(t),
          c = /Opened Control listener connection \(ready\) on 127\.0\.0\.1:(\d+)/.exec(t);
        if (!s || !c || !/Bootstrapped 100%/.test(t)) return;
        clearTimeout(reloj);
        si({ socks: +s[1], mando: +c[1] });
      });
    });
    const s = net.connect(mando, '127.0.0.1');
    let espera = null;
    s.on('error', () => espera?.(false));
    s.on('close', () => espera?.(false));
    s.on('data', x => espera?.(/^250 /m.test(String(x))));
    const di = o =>
      new Promise(si => {
        espera = si;
        s.write(o + '\r\n');
      });
    if (!(await di('AUTHENTICATE ' + fs.readFileSync(path.join(datos, 'control_auth_cookie')).toString('hex'))))
      throw Error('No se ha podido manejar Tor');
    return {
      socks,
      elige: c => di(`SETCONF ExitNodes={${c}} StrictNodes=1`),
      para: () => {
        s.destroy();
        p.kill();
      },
    };
  } catch (e) {
    p.kill();
    throw e;
  }
}

let marcha = null,
  hechos = 0,
  nuevos = [];
const mandos = { arranca, pide };
async function mide() {
  hechos = 0;
  nuevos = [];
  const t = await mandos.arranca();
  try {
    for (const pais of Object.keys(PAISES)) {
      const vez = i => mandos.pide(t.socks, `${pais}-${i}-${Date.now()}`);
      if (await t.elige(pais)) {
        // Las dos primeras a la vez: si no va ninguna, no hace falta esperar a la tercera.
        const l = await Promise.all([vez(0), vez(1)]);
        if (l.some(Boolean)) for (let i = 2; i < VECES; i++) l.push(await vez(i));
        const n = nota(l);
        if (n) nuevos = ordena([...nuevos, { pais, ...n }]);
      }
      hechos++;
    }
  } finally {
    t.para();
  }
  if (!nuevos.length) throw Error('No ha respondido ninguno. Mira si tienes conexión');
  D.datos().paises = { cuando: Date.now(), lista: nuevos.slice(0, MAXIMO) };
  D.guardar();
}
/// Una comprobación a la vez. Devuelve qué ha ido mal, o nada.
const comprueba = () =>
  (marcha ||= mide()
    .then(
      () => '',
      e => e.message || 'No se ha podido comprobar',
    )
    .finally(() => (marcha = null)));
const estado = () => {
  const g = D.datos().paises || {};
  return {
    comprobando: !!marcha,
    hechos,
    total: Object.keys(PAISES).length,
    cuando: g.cuando || 0,
    actual: T.pais(),
    lista: (marcha ? nuevos : g.lista || [])
      .filter(x => Object.hasOwn(PAISES, x.pais))
      .slice(0, MAXIMO)
      .map(x => ({ ...x, nombre: PAISES[x.pais] })),
  };
};
module.exports = { PAISES, MAXIMO, pide, nota, ordena, comprueba, estado, mandos };
