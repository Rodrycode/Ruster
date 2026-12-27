'use strict';
// Navegar desde otro país, gratis y sin cuenta: la red Tor deja elegir por dónde se sale.
// La lista se comprueba de verdad: cada país se prueba, el que no responde se quita y el resto se ordena por lo que tarda.
const fs = require('fs'),
  net = require('net'),
  path = require('path'),
  tls = require('tls'),
  D = require('../storage/data'),
  T = require('./tor');
/// Donde hay salidas (miradas en diciembre de 2026), de los que más tienen a los que menos: al final, muchos no responderán.
const PAISES = {
  nl: 'Países Bajos',
  de: 'Alemania',
  us: 'Estados Unidos',
  at: 'Austria',
  se: 'Suecia',
  fr: 'Francia',
  ch: 'Suiza',
  no: 'Noruega',
  dk: 'Dinamarca',
  ro: 'Rumanía',
  it: 'Italia',
  fi: 'Finlandia',
  pl: 'Polonia',
  is: 'Islandia',
  gb: 'Reino Unido',
  es: 'España',
  ca: 'Canadá',
  cz: 'Chequia',
  lu: 'Luxemburgo',
  jp: 'Japón',
  hu: 'Hungría',
  bg: 'Bulgaria',
  lt: 'Lituania',
  ua: 'Ucrania',
  hk: 'Hong Kong',
  sg: 'Singapur',
  za: 'Sudáfrica',
  rs: 'Serbia',
  ba: 'Bosnia y Herzegovina',
  md: 'Moldavia',
  be: 'Bélgica',
  hr: 'Croacia',
  ee: 'Estonia',
  si: 'Eslovenia',
  mx: 'México',
  cl: 'Chile',
  my: 'Malasia',
  tw: 'Taiwán',
  nz: 'Nueva Zelanda',
  id: 'Indonesia',
  tr: 'Turquía',
  kr: 'Corea del Sur',
  au: 'Australia',
  il: 'Israel',
  ae: 'Emiratos Árabes Unidos',
  cy: 'Chipre',
  pe: 'Perú',
  cr: 'Costa Rica',
  vn: 'Vietnam',
  az: 'Azerbaiyán',
};
/// Los que se prueban de primeras, y cuántos más cada vez que se piden.
const PRIMEROS = 20,
  TANDA = 10,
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
  const {
    proceso: p,
    socks,
    mando,
    datos,
  } = await T.aparte('comprobar', ['--ControlPort', '127.0.0.1:auto', '--CookieAuthentication', '1']);
  try {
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
  total = PRIMEROS,
  nuevos = [];
const CLAVES = Object.keys(PAISES),
  probados = () => Math.max(PRIMEROS, D.datos().paises?.probados || 0);
const mandos = { arranca, pide };
/// `mas`: los siguientes, que se suman a la lista. Si no, otra vez todos los que ya se habían probado.
async function mide(mas) {
  const antes = probados(),
    hasta = mas ? Math.min(CLAVES.length, antes + TANDA) : antes,
    tocan = CLAVES.slice(mas ? antes : 0, hasta);
  total = tocan.length;
  hechos = 0;
  nuevos = [];
  const t = await mandos.arranca();
  try {
    for (const pais of tocan) {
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
  if (!nuevos.length && !mas) throw Error('No ha respondido ninguno. Mira si tienes conexión');
  const g = D.datos().paises;
  D.datos().paises = {
    cuando: mas && g ? g.cuando : Date.now(),
    lista: mas ? ordena([...(g?.lista || []), ...nuevos]) : nuevos,
    probados: hasta,
  };
  D.guardar();
  if (!nuevos.length) throw Error('Ninguno de estos ha respondido');
}
/// Una comprobación a la vez. Devuelve qué ha ido mal, o nada.
const comprueba = mas =>
  (marcha ||= mide(mas)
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
    total,
    quedan: CLAVES.length - probados(),
    cuando: g.cuando || 0,
    actual: T.pais(),
    ultimo: D.datos().vpnUltimo || '',
    // Mientras se comprueba sigue la de antes, para poder elegir. La primera vez salen según responden.
    lista: (marcha && !g.lista?.length ? nuevos : g.lista || [])
      .filter(x => Object.hasOwn(PAISES, x.pais))
      .map(x => ({ ...x, nombre: PAISES[x.pais] })),
  };
};
module.exports = { PAISES, pide, nota, ordena, comprueba, estado, mandos };
