'use strict';
// Las VPN que añade el usuario: un archivo de WireGuard, que dan casi todas, o un servidor SOCKS5 con su contraseña.
// Las dos acaban en un proxy de este equipo, igual que Tor, y vpn.js las usa de la misma forma.
// Las claves se guardan cifradas con el llavero del sistema; sin llavero no se guardan.
const { app, safeStorage } = require('electron'),
  crypto = require('crypto'),
  fs = require('fs'),
  net = require('net'),
  path = require('path'),
  { EventEmitter } = require('events'),
  { spawn } = require('child_process');
const D = require('../storage/data'),
  PP = require('../profiles/profiles'),
  T = require('./tor'),
  { conCalma } = require('../profiles/locks');
/// wireproxy (licencia ISC) habla WireGuard sin permisos de administrador y sin tocar la red del equipo. Se baja la primera vez.
const VERSION = '1.1.3',
  HUELLAS = {
    'linux-x64': ['linux_amd64', 'e88c1d090740373fc606c1bafd81d9a5eadc642cce5667616e20e9d7a444f51c'],
    'linux-arm64': ['linux_arm64', '370e00bd2167960d1ecd1c3c1439715bbaa94a0a110a2040468670c9af6021b6'],
    'darwin-arm64': ['darwin_arm64', '28d34342c48c309b628d9c06ab4efc05b82fba49821f360605c02139c02547a5'],
    'darwin-x64': ['darwin_amd64', '5d89742a0f381d9508d3ad828a0d300dceee24fa49015427eaff42a23f7a50bd'],
    'win32-x64': ['windows_amd64', 'bce041ea9fe0f8a3351301dcbe29cdf6a523bb25cf9c62f17ebb5699a8051d0f'],
  };
const PREFIJO = 'propia-',
  base = () => path.join(app.getPath('userData'), 'vpn'),
  todas = () => D.datos().vpnPropias || [],
  busca = c => todas().find(x => PREFIJO + x.id === c);

// --- lo que escribe o trae el usuario ---
const CLAVE = /^[A-Za-z0-9+/]{43}=$/,
  VALEN = {
    interface: { privatekey: 'PrivateKey', address: 'Address', dns: 'DNS', mtu: 'MTU' },
    peer: {
      publickey: 'PublicKey',
      presharedkey: 'PresharedKey',
      endpoint: 'Endpoint',
      allowedips: 'AllowedIPs',
      persistentkeepalive: 'PersistentKeepalive',
    },
  };
/// Del archivo se cogen solo los datos de la conexión. Lo demás (órdenes que ejecutar, rutas) no se mira.
/// Devuelve la configuración limpia, o falla diciendo qué le pasa.
function lee(texto) {
  const partes = [];
  let parte = null;
  for (const l of String(texto)
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)) {
    const x = l.replace(/[#;].*$/, '').trim();
    if (!x) continue;
    const s = /^\[(\w+)\]$/.exec(x);
    if (s) {
      parte = VALEN[s[1].toLowerCase()] ? { que: s[1].toLowerCase(), d: {} } : null;
      if (parte) partes.push(parte);
      continue;
    }
    const [, k, v] = /^(\w+)\s*=\s*(.+)$/.exec(x) || [],
      n = k && parte && VALEN[parte.que][k.toLowerCase()];
    // Un «$» sería una variable del sistema.
    if (n && !v.includes('$')) parte.d[n] = parte.d[n] ? `${parte.d[n]}, ${v}` : v;
  }
  const yo = partes.find(x => x.que === 'interface')?.d,
    otros = partes.filter(x => x.que === 'peer').map(x => x.d);
  if (!yo || !otros.length) throw Error('Ese archivo no es de WireGuard. Tiene que acabar en .conf');
  if (!CLAVE.test(yo.PrivateKey || '') || !yo.Address) throw Error('Al archivo le falta tu clave o tu dirección');
  if (!otros.every(o => CLAVE.test(o.PublicKey || '') && /^\S+:\d+$/.test(o.Endpoint || '')))
    throw Error('Al archivo le falta el servidor o su clave');
  // Sin esto, los nombres de las webs se preguntarían por la conexión normal.
  yo.DNS = (yo.DNS || '')
    .split(/[\s,]+/)
    .filter(x => net.isIP(x))
    .join(', ');
  yo.DNS ||= '1.1.1.1';
  const pon = (n, d) => [`[${n}]`, ...Object.entries(d).map(([k, v]) => `${k} = ${v}`), ''];
  return [...pon('Interface', yo), ...otros.flatMap(o => pon('Peer', o))].join('\n');
}
/// Guarda una nueva y devuelve su código. `x`: { nombre, texto } de WireGuard, o { nombre, host, puerto, usuario, clave }.
function pon(x) {
  if (!D.claves.posible()) throw Error('No hay llavero en este equipo, y sin él no se puede guardar la clave');
  let secreto,
    tipo = 'socks5';
  if (x.texto !== undefined) {
    tipo = 'wireguard';
    secreto = lee(x.texto);
  } else {
    const m = /^(?:socks5h?:\/\/)?(\[[0-9a-f:]+\]|[^\s:/@]+)(?::(\d+))?\/?$/i.exec(String(x.host || '').trim()),
      puerto = +(m?.[2] || x.puerto),
      usuario = String(x.usuario || ''),
      clave = String(x.clave || '');
    if (!m) throw Error('Escribe el servidor, por ejemplo es.mivpn.com');
    if (!(Number.isInteger(puerto) && puerto > 0 && puerto < 65536))
      throw Error('Falta el puerto: un número entre 1 y 65535');
    if (Buffer.byteLength(usuario) > 255 || Buffer.byteLength(clave) > 255)
      throw Error('El usuario o la contraseña son demasiado largos');
    secreto = JSON.stringify({ host: m[1].replace(/^\[|\]$/g, ''), puerto, usuario, clave });
  }
  const id = crypto.randomUUID().slice(0, 8),
    nombre =
      String(x.nombre || '')
        .trim()
        .slice(0, 40) || 'Mi VPN';
  D.datos().vpnPropias = [
    ...todas(),
    { id, nombre, tipo, secreto: safeStorage.encryptString(secreto).toString('base64') },
  ];
  D.guardar();
  return PREFIJO + id;
}
function quita(c) {
  D.datos().vpnPropias = todas().filter(x => PREFIJO + x.id !== c);
  D.guardar();
}

// --- conectar ---
let trayendo = null;
const programa = () =>
  (trayendo ||= conCalma(path.join(PP.raiz(), 'vpn', 'candado'), trae).finally(() => (trayendo = null)));
async function trae() {
  const h = parseInt(process.versions.electron, 10) >= 35 && HUELLAS[process.platform + '-' + process.arch];
  if (!h) throw Error('WireGuard no funciona en este equipo');
  // El programa, uno para todos los perfiles. Las claves, cada uno las suyas.
  const dir = path.join(PP.raiz(), 'vpn', 'wireproxy-' + VERSION),
    exe = path.join(dir, process.platform === 'win32' ? 'wireproxy.exe' : 'wireproxy');
  if (fs.existsSync(path.join(dir, 'listo'))) return exe;
  const r = await (
    await require('./proxy').directa()
  ).fetch(`https://github.com/whyvl/wireproxy/releases/download/v${VERSION}/wireproxy_${h[0]}.tar.gz`, {
    credentials: 'omit',
    signal: AbortSignal.timeout(120000),
  });
  if (!r.ok) throw Error('no se ha podido bajar WireGuard');
  const b = Buffer.from(await r.arrayBuffer());
  if (crypto.createHash('sha256').update(b).digest('hex') !== h[1]) throw Error('la huella de WireGuard no coincide');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  T.abreTar(b, dir, /^(\.\/)?wireproxy(\.exe)?$/);
  fs.chmodSync(exe, 0o700);
  fs.writeFileSync(path.join(dir, 'listo'), '');
  return exe;
}
const libre = () =>
  new Promise((si, no) => {
    const s = net.createServer().on('error', no);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => si(port));
    });
  });
async function wireguard(texto, nace) {
  const exe = await programa(),
    puerto = await libre(),
    f = path.join(base(), crypto.randomUUID() + '.conf'),
    borra = () => fs.rmSync(f, { force: true });
  fs.mkdirSync(base(), { recursive: true, mode: 0o700 });
  for (const x of fs.readdirSync(base())) if (x.endsWith('.conf')) fs.rmSync(path.join(base(), x), { force: true }); // Si Ruster se cerró de golpe, quedó ahí.
  fs.writeFileSync(f, `${texto}\n[Socks5]\nBindAddress = 127.0.0.1:${puerto}\n`, { mode: 0o600 });
  const p = spawn(exe, ['-c', f, '-s'], { stdio: 'ignore', windowsHide: true });
  p.on('error', borra);
  p.on('exit', borra);
  nace(p);
  return { p, puerto, listo: borra }; // Leído el archivo, la clave no se queda en el disco.
}
/// Chromium no sabe dar usuario y contraseña a un SOCKS5: este paso intermedio los pone por él.
async function socks5({ host, puerto, usuario, clave }, nace) {
  const p = new EventEmitter(),
    vivos = new Set(),
    s = net.createServer(c => {
      const d = net.connect(puerto, host),
        corta = () => {
          c.destroy();
          d.destroy();
          vivos.delete(c);
        };
      vivos.add(c);
      for (const x of [c, d]) x.on('error', corta).on('close', corta);
      const u = Buffer.from(usuario),
        k = Buffer.from(clave);
      let paso = 0,
        b = Buffer.alloc(0);
      d.on('connect', () => d.write(Buffer.from(u.length ? [5, 2, 0, 2] : [5, 1, 0])));
      const pasa = () => {
        d.removeListener('data', lee);
        c.write(Buffer.from([5, 0])); // Al navegador se le contesta cuando el servidor ya ha aceptado.
        c.pipe(d).pipe(c);
      };
      function lee(x) {
        b = Buffer.concat([b, x]);
        if (b.length < 2) return;
        const r = b[1];
        if (b[0] !== (paso ? 1 : 5)) return corta(); // No es un SOCKS5.
        b = b.subarray(2);
        if (!paso && r === 2 && u.length) {
          paso = 1;
          d.write(Buffer.concat([Buffer.from([1, u.length]), u, Buffer.from([k.length]), k]));
        } else if (r === 0) pasa();
        else corta();
      }
      d.on('data', lee);
      c.once('data', () => c.pause()); // El saludo del navegador: siempre es sin contraseña.
    });
  p.kill = () => {
    if (p.muerto) return;
    p.muerto = true;
    for (const c of vivos) c.destroy();
    s.close();
    p.emit('exit');
  };
  nace(p);
  await new Promise((si, no) => s.on('error', no).listen(0, '127.0.0.1', si));
  return { p, puerto: s.address().port, listo() {} };
}
/// ¿Se llega a internet por ahí? Los dos dicen que están listos sin haber hablado aún con su servidor.
const PRUEBA = { host: 'www.google.com', puerto: 443 };
const llega = puerto =>
  new Promise(si => {
    const s = net.connect(puerto, '127.0.0.1'),
      fin = x => {
        clearTimeout(reloj);
        s.destroy();
        si(x);
      },
      reloj = setTimeout(fin, 6000, false),
      h = Buffer.from(PRUEBA.host);
    let paso = 0;
    s.on('error', () => fin(false)).on('close', () => fin(false));
    s.on('connect', () => s.write(Buffer.from([5, 1, 0])));
    s.on('data', b => {
      if (b[0] !== 5) return fin(false);
      if (paso++) return fin(b[1] === 0);
      if (b[1] !== 0) return fin(false);
      s.write(
        Buffer.concat([Buffer.from([5, 1, 0, 3, h.length]), h, Buffer.from([PRUEBA.puerto >> 8, PRUEBA.puerto & 255])]),
      );
    });
  });
/// Conecta la VPN `c`. Devuelve lo mismo que tor.js: su proceso y el puerto por el que se sale.
async function abre(c, { nace }) {
  const x = busca(c);
  if (!x) throw Error('ya no está');
  if (require('./proxy').fijoUsuario()) throw Error('no puede salir por el proxy que tienes puesto');
  let secreto;
  try {
    secreto = safeStorage.decryptString(Buffer.from(x.secreto, 'base64'));
  } catch {
    throw Error('no se ha podido leer su clave del llavero');
  }
  let muerto = false;
  const { p, puerto, listo } = await (x.tipo === 'wireguard'
    ? wireguard(secreto, nace)
    : socks5(JSON.parse(secreto), nace));
  p.on('exit', () => (muerto = true));
  p.on('error', () => (muerto = true));
  for (let i = 0; i < 5 && !muerto; i++) {
    // Si se ha cerrado, lo que contesta en ese puerto no es él: otro programa se lo ha quedado.
    if ((await llega(puerto)) && !muerto) {
      listo();
      return { proceso: p, socks: puerto };
    }
    await new Promise(z => setTimeout(z, 600));
  }
  p.kill();
  throw Error(x.tipo === 'wireguard' ? 'su servidor no contesta' : 'su servidor no contesta o no acepta la contraseña');
}
module.exports = {
  PRUEBA,
  abre,
  lee,
  pon,
  quita,
  es: c => !!busca(c),
  nombre: c => busca(c)?.nombre || '',
  lista: () => todas().map(({ id, nombre, tipo }) => ({ clave: PREFIJO + id, nombre, tipo })),
};
