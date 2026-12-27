'use strict';
// Lo que se deja en la carpeta va cifrado con una clave que sale de la frase. Todo es de Node: scrypt, AES-256-GCM y HMAC-SHA256.
// El formato, byte a byte, está en docs/sincronizar.md. Si cambia algo de aquí, cambia VERSION.
const crypto = require('crypto'),
  { promisify } = require('util');
const scrypt = promisify(crypto.scrypt),
  MARCA = Buffer.from('RUSTSYNC'),
  VERSION = 1,
  SAL = 16,
  NONCE = 12,
  SELLO = 16,
  CABEZA = MARCA.length + 1 + SAL + NONCE,
  /// Fijo en cada versión: si lo dijera el archivo, uno malicioso podría pedir toda la memoria.
  COSTE = { N: 2 ** 17, r: 8, p: 1, maxmem: 2 ** 28 },
  /// Se rellena hasta un múltiplo de esto, para que el tamaño no diga cuántas cosas hay.
  BLOQUE = 65536,
  TOPE = 32 * 2 ** 20;

// --- la frase ---
// 128 bits al azar y 16 de comprobación, en ocho palabras inventadas de tres sílabas: seis bits cada una.
const CONSONANTES = 'bcdfgjklmnprstvz',
  VOCALES = 'aeio',
  huella = b => crypto.createHash('sha256').update('ruster frase').update(b).digest().subarray(0, 2);
function escribe(secreto) {
  const b = Buffer.concat([secreto, huella(secreto)]);
  let bits = '';
  for (const x of b) bits += x.toString(2).padStart(8, '0');
  return bits
    .match(/.{6}/g)
    .map(s => CONSONANTES[parseInt(s.slice(0, 4), 2)] + VOCALES[parseInt(s.slice(4), 2)])
    .join('')
    .match(/.{6}/g)
    .join(' ');
}
/// De lo que ha escrito el usuario al secreto. Nada si falta algo o hay una letra mal.
function lee(frase) {
  const t = String(frase ?? '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
  if (!/^([bcdfgjklmnprstvz][aeio]){24}$/.test(t)) return null;
  let bits = '';
  for (const [c, v] of t.match(/../g))
    bits += CONSONANTES.indexOf(c).toString(2).padStart(4, '0') + VOCALES.indexOf(v).toString(2).padStart(2, '0');
  const b = Buffer.from(bits.match(/.{8}/g).map(x => parseInt(x, 2))),
    secreto = b.subarray(0, 16);
  return huella(secreto).equals(b.subarray(16)) ? secreto : null;
}
const nuevoSecreto = () => crypto.randomBytes(16),
  nuevaSal = () => crypto.randomBytes(SAL);

// --- cerrar y abrir ---
/// Cada equipo tiene su sal, así que cada uno cifra con una clave distinta.
const clave = (secreto, sal) => scrypt(secreto, sal, 32, COSTE);
/// `nombre`: el del archivo. Va autenticado: con el de otro no se abre.
const ligado = (cabeza, nombre) => Buffer.concat([cabeza, Buffer.from(nombre)]);
function cierra(clave, sal, nombre, dato) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(dato.length);
  const lleno = Buffer.alloc(Math.ceil((4 + dato.length) / BLOQUE) * BLOQUE);
  Buffer.concat([largo, dato]).copy(lleno);
  // Al azar cada vez, y no una cuenta: una copia de seguridad devuelta haría que la cuenta se repitiera.
  const nonce = crypto.randomBytes(NONCE),
    cabeza = Buffer.concat([MARCA, Buffer.from([VERSION]), sal, nonce]),
    c = crypto.createCipheriv('aes-256-gcm', clave, nonce, { authTagLength: SELLO }).setAAD(ligado(cabeza, nombre));
  return Buffer.concat([cabeza, c.update(lleno), c.final(), c.getAuthTag()]);
}
/// Qué es, sin abrirlo: «bien», «nuevo» si lo ha hecho un Ruster que sabe más, o «malo».
function mira(b) {
  if (b.length < MARCA.length + 1 || !b.subarray(0, MARCA.length).equals(MARCA)) return 'malo';
  if (b[MARCA.length] > VERSION) return 'nuevo';
  if (b[MARCA.length] !== VERSION || b.length < CABEZA + BLOQUE + SELLO || b.length > TOPE) return 'malo';
  return (b.length - CABEZA - SELLO) % BLOQUE ? 'malo' : 'bien';
}
const salDe = b => b.subarray(MARCA.length + 1, MARCA.length + 1 + SAL);
/// Falla si se ha tocado un solo bit, si la clave no es o si no es el archivo que dice ser.
function abre(clave, nombre, b) {
  if (mira(b) !== 'bien') throw Error('no es un archivo de estos');
  const cabeza = b.subarray(0, CABEZA),
    d = crypto
      .createDecipheriv('aes-256-gcm', clave, cabeza.subarray(-NONCE), { authTagLength: SELLO })
      .setAAD(ligado(cabeza, nombre))
      .setAuthTag(b.subarray(-SELLO)),
    lleno = Buffer.concat([d.update(b.subarray(CABEZA, -SELLO)), d.final()]),
    largo = lleno.readUInt32BE();
  if (largo > lleno.length - 4) throw Error('el largo no cuadra');
  return lleno.subarray(4, 4 + largo);
}
/// El nombre de cada cosa dentro del estado. Lo borrado deja solo esto: sin el secreto del grupo no se sabe qué era.
const nombra = (grupo, tipo, ...partes) =>
  `${tipo}:${crypto
    .createHmac('sha256', grupo)
    .update(JSON.stringify([tipo, ...partes]))
    .digest('base64url')
    .slice(0, 22)}`;
module.exports = {
  VERSION,
  TOPE,
  BLOQUE,
  escribe,
  lee,
  nuevoSecreto,
  nuevaSal,
  clave,
  cierra,
  mira,
  salDe,
  abre,
  nombra,
};
