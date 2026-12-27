const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  { createHash } = require('node:crypto');
const { qr, dibujo } = require('../../app/windows/qr.js');
const huella = t =>
  createHash('sha256')
    .update(
      qr(t)
        .map(f => f.join(''))
        .join('\n'),
    )
    .digest('hex')
    .slice(0, 16);
test('el lado crece con lo que lleva, y cabe el código de una passkey', () => {
  assert.equal(qr('A').length, 21);
  assert.equal(qr('FIDO:/' + '7'.repeat(170)).length, 7 * 4 + 17);
  assert.ok(qr('FIDO:/' + '7'.repeat(700)));
});
// Estos se han leído bien con un lector ajeno (jsQR): si cambian, hay que volver a leerlos.
test('dibuja lo mismo que se leyó', () => {
  assert.equal(huella('FIDO:/' + '0123456789'.repeat(17)), 'f8bf5ec51e932253');
  assert.equal(huella('FIDO:/' + '0123456789'.repeat(30)), '02b8e39d81de29da');
});
test('lo que no puede llevar no se dibuja', () => {
  assert.equal(qr('minúsculas'), null);
  assert.equal(qr('7'.repeat(5000)), null);
  assert.equal(dibujo('ñ'), null);
});
test('deja el margen blanco', () => {
  const d = dibujo('A');
  assert.equal(d.lado, 29);
  assert.ok(d.d.startsWith('M4 4h1v1h-1z'));
});
