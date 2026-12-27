'use strict';
// Junta en un PNG varios trozos de la misma anchura, uno debajo de otro. Se comprime fuera del hilo principal: con una página larga, el
// de Electron dejaba Ruster parado varios segundos.
const zlib = require('zlib');
const FIRMA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const respira = () => new Promise(s => setImmediate(s));

let tabla;
function crc(b) {
  if (zlib.crc32) return zlib.crc32(b);
  // El motor de Windows 7 no lo trae.
  tabla ||= Int32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  let c = -1;
  for (const x of b) c = tabla[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function bloque(tipo, datos) {
  const b = Buffer.alloc(datos.length + 12);
  b.writeUInt32BE(datos.length, 0);
  b.write(tipo, 4, 'latin1');
  datos.copy(b, 8);
  b.writeUInt32BE(crc(b.subarray(4, datos.length + 8)), datos.length + 8);
  return b;
}
/// El ancho y el alto que dice un PNG.
const medidas = b => ({ ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20) });

/// `trozos`: PNG. `puntos` da los de cada uno, en BGRA (`nativeImage`).
async function junta(trozos, puntos) {
  if (trozos.length === 1) return trozos[0];
  const { ancho } = medidas(trozos[0]),
    alto = trozos.reduce((n, t) => n + medidas(t).alto, 0),
    z = zlib.createDeflate({ level: 5 }),
    salen = [],
    fin = new Promise((s, no) =>
      z
        .on('data', d => salen.push(d))
        .on('end', s)
        .on('error', no),
    );
  for (const t of trozos) {
    const m = medidas(t);
    if (m.ancho !== ancho) throw Error('Los trozos no miden lo mismo');
    const de = puntos(t),
      lleva = Buffer.allocUnsafe((ancho * 3 + 1) * m.alto);
    if (de.length !== ancho * m.alto * 4) throw Error('Un trozo ha salido mal');
    for (let y = 0, i = 0, o = 0; y < m.alto; y++) {
      lleva[o++] = 0; // Sin filtro.
      for (let x = 0; x < ancho; x++, i += 4) {
        lleva[o++] = de[i + 2];
        lleva[o++] = de[i + 1];
        lleva[o++] = de[i];
      }
    }
    if (!z.write(lleva)) await new Promise(s => z.once('drain', s));
    await respira();
  }
  z.end();
  await fin;
  const c = Buffer.alloc(13);
  c.writeUInt32BE(ancho, 0);
  c.writeUInt32BE(alto, 4);
  c.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    FIRMA,
    bloque('IHDR', c),
    bloque('IDAT', Buffer.concat(salen)),
    bloque('IEND', Buffer.alloc(0)),
  ]);
}
module.exports = { junta, medidas };
