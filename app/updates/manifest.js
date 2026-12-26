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
module.exports = { REPO, EDICIONES, numeros, mayor, edicion, nombre, claves, abre, archivo };
