const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { nota, ordena } = require('./fake-electron').app('network/countries');

test('un país que falla más de una vez no entra en la lista', () => {
  assert.equal(nota([null, null]), null);
  assert.equal(nota([300, null, null]), null);
  assert.deepEqual(nota([900, 300, 500]), { ms: 500, fallos: 0 });
  assert.deepEqual(nota([900, null, 500]), { ms: 900, fallos: 1 });
});
test('primero el más rápido, y un fallo cuenta como tardar el doble', () => {
  const l = [
    { pais: 'fr', ms: 600, fallos: 1 },
    { pais: 'de', ms: 1000, fallos: 0 },
    { pais: 'nl', ms: 400, fallos: 0 },
  ];
  assert.deepEqual(
    ordena(l).map(x => x.pais),
    ['nl', 'de', 'fr'],
  );
});
