'use strict';
// Lee un paquete de la Chrome Web Store (.crx, versión 3), comprueba que nadie lo ha tocado y saca sus archivos.
// Formato: chromium/src/components/crx_file/crx3.proto. La biblioteca que habla con la tienda no comprueba la firma.
const crypto = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  zlib = require('zlib');

/// La clave con la que la tienda firma todo lo que reparte: es la que pide Chrome para lo que baja de ella.
const TIENDA = '61f7f2a6bfcf74cd0bc1fe2497cc9b04254c658f79f2145392867ea8366367cf';
const TOPE = 400 * 1024 * 1024,
  ARCHIVOS = 20000;
const sha = (...b) => b.reduce((h, x) => h.update(x), crypto.createHash('sha256')).digest();
/// Los 16 primeros bytes de la clave, con letras de la «a» a la «p».
const letras = b => [...b.subarray(0, 16).toString('hex')].map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');

/// Los campos con contenido de un mensaje de protobuf: { número: [trozos] }.
function campos(b) {
  const r = {};
  let i = 0;
  const numero = () => {
    let n = 0;
    for (let k = 0; ; k++) {
      if (i >= b.length || k > 4) throw Error('La cabecera del paquete está mal');
      const x = b[i++];
      n += (x & 127) * 2 ** (7 * k);
      if (x < 128) return n;
    }
  };
  while (i < b.length) {
    const t = numero();
    if ((t & 7) !== 2) throw Error('La cabecera del paquete está mal');
    const n = numero();
    if (i + n > b.length) throw Error('La cabecera del paquete está mal');
    (r[Math.floor(t / 8)] ||= []).push(b.subarray(i, i + n));
    i += n;
  }
  return r;
}
/// Devuelve { id, clave, zip } o falla. `deTienda`: además tiene que llevar la firma de la tienda.
function abre(b, { deTienda = true } = {}) {
  if (b.length < 16 || b.toString('latin1', 0, 4) !== 'Cr24' || b.readUInt32LE(4) !== 3)
    throw Error('No es un paquete de extensión que se pueda comprobar');
  const n = b.readUInt32LE(8);
  if (12 + n > b.length) throw Error('El paquete está incompleto');
  const h = campos(b.subarray(12, 12 + n)),
    zip = b.subarray(12 + n),
    firmado = h[10000]?.[0];
  if (!firmado) throw Error('El paquete no está firmado');
  const largo = Buffer.alloc(4);
  largo.writeUInt32LE(firmado.length);
  const id = campos(firmado)[1]?.[0],
    todo = [Buffer.from('CRX3 SignedData\0'), largo, firmado, zip];
  if (id?.length !== 16) throw Error('El paquete no dice de qué extensión es');
  let clave = null,
    tienda = false;
  for (const p of [...(h[2] || []), ...(h[3] || [])]) {
    const { 1: [k] = [], 2: [firma] = [] } = campos(p);
    if (!k || !firma) throw Error('El paquete no está bien firmado');
    const v = crypto.createVerify('sha256');
    for (const x of todo) v.update(x);
    if (!v.verify({ key: k, format: 'der', type: 'spki' }, firma)) throw Error('La firma del paquete no es buena');
    const s = sha(k);
    if (s.subarray(0, 16).equals(id)) clave = k;
    if (s.toString('hex') === TIENDA) tienda = true;
  }
  if (!clave) throw Error('El paquete no está firmado por quien hizo la extensión');
  if (deTienda && !tienda) throw Error('El paquete no viene de la Chrome Web Store');
  return { id: letras(id), clave: clave.toString('base64'), zip };
}

/// Los archivos de un zip, como [nombre, contenido]. Falla con rutas que se salgan de la carpeta.
function archivos(z) {
  let f = z.length - 22;
  while (f >= 0 && z.readUInt32LE(f) !== 0x06054b50) f--;
  if (f < 0) throw Error('El paquete está incompleto');
  const n = z.readUInt16LE(f + 10),
    r = [];
  let i = z.readUInt32LE(f + 16),
    total = 0;
  if (n > ARCHIVOS) throw Error('El paquete lleva demasiados archivos');
  for (let k = 0; k < n; k++) {
    if (z.readUInt32LE(i) !== 0x02014b50) throw Error('El paquete está mal');
    const modo = z.readUInt16LE(i + 10),
      junto = z.readUInt32LE(i + 20),
      suelto = z.readUInt32LE(i + 24),
      largo = z.readUInt16LE(i + 28),
      donde = z.readUInt32LE(i + 42),
      nombre = z.toString('utf8', i + 46, i + 46 + largo);
    i += 46 + largo + z.readUInt16LE(i + 30) + z.readUInt16LE(i + 32);
    if (nombre.endsWith('/')) continue;
    if (/^[/\\]|^[a-z]:|\0|\\/i.test(nombre) || nombre.split('/').includes('..'))
      throw Error('El paquete lleva un archivo con una ruta que no vale');
    if ((total += suelto) > TOPE) throw Error('El paquete ocupa demasiado');
    const a = donde + 30 + z.readUInt16LE(donde + 26) + z.readUInt16LE(donde + 28),
      t = z.subarray(a, a + junto);
    if (modo !== 0 && modo !== 8) throw Error('El paquete está comprimido de una forma que no se conoce');
    const c = modo ? zlib.inflateRawSync(t, { maxOutputLength: suelto || 1 }) : t;
    if (c.length !== suelto) throw Error('El paquete está mal');
    r.push([nombre, c]);
  }
  return r;
}
/// Los deja en `carpeta`, que no tiene que existir. La clave va en el manifiesto: sin ella el identificador saldría de la ruta.
function saca({ zip, clave }, carpeta) {
  const l = archivos(zip),
    m = manifiesto(l);
  for (const [n, c] of l) {
    if (n.startsWith('_metadata/')) continue; // De Chrome. Electron no carga una carpeta que empiece así.
    const d = path.join(carpeta, n);
    fs.mkdirSync(path.dirname(d), { recursive: true });
    fs.writeFileSync(d, n === 'manifest.json' ? JSON.stringify({ ...m, key: clave }, null, 2) : c, { flag: 'wx' });
  }
  return m;
}
const manifiesto = l => {
  const c = l.find(x => x[0] === 'manifest.json')?.[1];
  if (!c) throw Error('El paquete no lleva manifiesto');
  return JSON.parse(c.toString('utf8').replace(/^\uFEFF/, ''));
};
module.exports = { abre, archivos, saca, manifiesto, letras };
