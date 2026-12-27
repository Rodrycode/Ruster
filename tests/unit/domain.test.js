const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { dominio } = require('../../app/storage/domain.js');

test('el dominio principal de cada dirección', () => {
  for (const [h, d] of [
    ['ejemplo.com', 'ejemplo.com'],
    ['www.ejemplo.com', 'ejemplo.com'],
    ['.Cuenta.Ejemplo.com', 'ejemplo.com'],
    ['a.b.tienda.co.uk', 'tienda.co.uk'],
    ['sede.madrid.gob.es', 'madrid.gob.es'],
    ['co.uk', 'co.uk'],
    ['yo.github.io', 'yo.github.io'],
    ['www.yo.github.io', 'yo.github.io'],
    ['t.co', 't.co'],
    ['api.t.co', 't.co'],
    ['192.168.1.10', '192.168.1.10'],
    ['[::1]', '[::1]'],
    ['localhost', 'localhost'],
    ['', ''],
  ])
    assert.equal(dominio(h), d, h);
});
