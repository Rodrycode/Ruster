'use strict';
const test = require('node:test'),
  assert = require('node:assert'),
  { createHash } = require('crypto');
require('../../app/ui/qr.js');
const { codigoQR } = globalThis;
const TEXTO = 'https://ejemplo.test/ñ?a=' + 'xY3-%€z9'.repeat(200),
  huella = m =>
    createHash('sha256')
      .update(m.map(f => f.join('')).join('\n'))
      .digest('hex')
      .slice(0, 16);

// Estos dibujos se leyeron bien con dos lectores ajenos (jsQR y ZXing). Si alguno cambia, hay que volver a leerlo.
test('los códigos comprobados siguen iguales', () => {
  const l = {
    20: 'a1ad3623aed27e2e',
    150: '19f386d7d81d4250',
    400: 'b3d2cc795b37358d',
    520: 'b2512c356f37f64f',
    900: 'd7f39e677db1e8a5',
    1000: 'c39ad793cf667679',
  };
  for (const [n, h] of Object.entries(l)) assert.equal(huella(codigoQR(TEXTO.slice(0, n))), h, n);
});
test('crece con la dirección, y si no cabe lo dice', () => {
  assert.equal(codigoQR('a').length, 21);
  assert.equal(codigoQR('a'.repeat(15)).length, 25);
  assert.equal(codigoQR('a'.repeat(1273)).length, 117);
  assert.equal(codigoQR('a'.repeat(1274)), null);
});
