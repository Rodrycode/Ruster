'use strict';
// Qué versión es más nueva, qué instalador toca en este equipo y si update.json es de quien publica Ruster.
// No toca la red ni el disco. Lo usan también los scripts que publican, así que no pide nada de Electron.
const crypto = require('crypto');
const REPO = 'Rodrycode/Ruster',
  /// Como acaba el nombre de cada instalador: Ruster-0.7.0-Linux.deb.
  EDICIONES = ['Linux.deb', 'Windows-10-11.exe', 'Windows-7.exe', 'Mac-Chip-Apple.dmg', 'Mac-Intel.dmg'],
  TOPE = 2 ** 31; // Ninguno pasa de 2 GB. Lo que diga más está mal hecho.

/// Los tres números, o nada si no es una versión de las nuestras.
const numeros = v => {
  const m = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})$/.exec(String(v));
  return m && m.slice(1).map(Number);
};
/// ¿Es `a` posterior a `b`? Como números: 0.10.0 va después de 0.9.0. Lo que no se entiende, no lo es.
function mayor(a, b) {
  const x = numeros(a),
    y = numeros(b);
  if (!x || !y) return false;
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}
/// El instalador de este equipo, o nada si no hay ninguno para él. `sistema` es la versión de Windows y `electron`, la del motor.
function edicion({ plataforma, arq, rosetta, sistema = '', electron = '' }) {
  if (plataforma === 'darwin') return arq === 'arm64' || rosetta ? 'Mac-Chip-Apple.dmg' : 'Mac-Intel.dmg';
  if (arq !== 'x64') return '';
  if (plataforma === 'linux') return 'Linux.deb';
  if (plataforma !== 'win32') return '';
  if (parseInt(electron) > 22) return 'Windows-10-11.exe';
  // Un Windows 7 que se pasó al 10: su instalador ya no le vale, y el otro no se ha probado encima de este.
  return parseInt(sistema) >= 10 ? '' : 'Windows-7.exe';
}
const nombre = (version, ed) => `Ruster-${version}-${ed}`;

/// Las claves públicas del archivo. Si una está mal escrita, falla: mejor que dar por bueno un archivo a medias.
const claves = texto =>
  String(texto)
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('#'))
    .map(l => {
      const k = crypto.createPublicKey({ key: Buffer.from(l, 'base64'), format: 'der', type: 'spki' });
      if (k.asymmetricKeyType !== 'ed25519') throw Error('la clave pública no es Ed25519');
      return k;
    });
/// Lo que dice update.json, si la firma es buena. Se comprueba sobre los bytes que llegan, antes de leerlos.
function abre(bytes, firma, publicas) {
  const f = Buffer.from(String(firma).trim(), 'base64');
  if (f.length !== 64 || !publicas.some(k => crypto.verify(null, bytes, k, f))) throw Error('la firma no es buena');
  const x = JSON.parse(bytes.toString('utf8'));
  if (!numeros(x?.version) || !Array.isArray(x.archivos)) throw Error('update.json no se entiende');
  return x;
}
/// El archivo que toca, con su tamaño y su huella. `version` es la que se ha pedido: una firmada, pero de otra, no vale.
function archivo(x, version, ed) {
  if (x.version !== version) throw Error(`update.json es de la ${x.version}, no de la ${version}`);
  const a = x.archivos.find(y => y?.nombre === nombre(version, ed));
  if (!a) throw Error('no hay instalador para este equipo');
  if (!Number.isSafeInteger(a.tam) || a.tam <= 0 || a.tam > TOPE || !/^[0-9a-f]{64}$/.test(a.sha256))
    throw Error('update.json no se entiende');
  return { nombre: a.nombre, tam: a.tam, sha256: a.sha256 };
}
/// De la lista de Releases, la más nueva que sirva aquí. Con ella vienen también las previas, que es como se publican por ahora.
/// Si a una le falta el instalador de este equipo, no cuenta. `ed` vacía: no hay ninguno para él, y se avisa de cualquiera.
function laNueva(lista, actual, ed) {
  let n = null;
  for (const r of Array.isArray(lista) ? lista : []) {
    const tag = r?.tag_name,
      version = numeros(tag)?.join('.');
    if (r?.draft || !mayor(version, n?.version || actual)) continue;
    if (ed && !r.assets?.some(a => a?.name === nombre(version, ed))) continue;
    n = { version, tag, fecha: r.published_at || '', notas: limpia(r.body) };
  }
  return n;
}
/// Las novedades se enseñan como texto: fuera las marcas de Markdown, y no más de lo que se lee.
const limpia = t =>
  String(t || '')
    .replace(/<!--.*?-->/gs, '')
    .replace(/\r/g, '')
    .replace(/^#+ */gm, '')
    .replace(/\*\*/g, '')
    .replace(/^\* /gm, '• ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 4000);
const HORA = 3600e3;
/// Al abrir Ruster, si no se acaba de mirar, y una vez al día. Si ha fallado, no antes de una hora.
function toca({ mirado = 0, intento = 0, abriendo }, ahora = Date.now()) {
  const hace = t => (t > ahora ? Infinity : ahora - t); // Con el reloj atrasado, como si nunca se hubiera mirado.
  return hace(intento) > HORA && hace(mirado) > (abriendo ? HORA : 24 * HORA);
}
module.exports = { REPO, EDICIONES, numeros, mayor, edicion, nombre, claves, abre, archivo, laNueva, toca };
