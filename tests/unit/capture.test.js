const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  zlib = require('node:zlib');
const { app } = require('./fake-electron.js');
const { junta, medidas } = app('capture/png.js');
/// Un PNG de mentira: solo se miran sus medidas, y los puntos se dan aparte.
const trozo = (ancho, alto, color) => {
  const b = Buffer.alloc(40);
  b.writeUInt32BE(ancho, 16);
  b.writeUInt32BE(alto, 20);
  b.color = color;
  return b;
};
const puntos = b => {
  const { ancho, alto } = medidas(b),
    p = Buffer.alloc(ancho * alto * 4);
  for (let i = 0; i < p.length; i += 4) p.set([...b.color].reverse().concat(255), i);
  return p;
};
test('los trozos salen en orden, uno debajo de otro', async () => {
  const r = await junta([trozo(3, 2, [255, 0, 0]), trozo(3, 1, [0, 255, 0]), trozo(3, 2, [0, 0, 255])], puntos);
  assert.deepEqual(medidas(r), { ancho: 3, alto: 5 });
  // Los bloques, con su comprobación.
  const l = {};
  for (let i = 8; i < r.length;) {
    const n = r.readUInt32BE(i),
      tipo = r.toString('latin1', i + 4, i + 8);
    l[tipo] = r.subarray(i + 8, i + 8 + n);
    assert.equal(r.readUInt32BE(i + 8 + n), zlib.crc32(r.subarray(i + 4, i + 8 + n)), tipo);
    i += n + 12;
  }
  assert.deepEqual(Object.keys(l), ['IHDR', 'IDAT', 'IEND']);
  const p = zlib.inflateSync(l.IDAT);
  assert.equal(p.length, 5 * 10);
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(y => [...p.subarray(y * 10 + 1, y * 10 + 4)].join()),
    ['255,0,0', '255,0,0', '0,255,0', '0,0,255', '0,0,255'],
  );
});
test('uno solo se queda como está, y si no encajan se dice', async () => {
  const uno = trozo(3, 2, [1, 2, 3]);
  assert.equal(await junta([uno], puntos), uno);
  await assert.rejects(junta([uno, trozo(4, 2, [0, 0, 0])], puntos));
});
