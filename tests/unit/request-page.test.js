const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const { paginaDe } = app('shield/request-page.js');
const A = 'https://a.test/uno',
  B = 'https://b.test/dos';

test('cada petición es de la página que la pide', () => {
  assert.equal(paginaDe(A, null, 'https://a.test/'), A);
  assert.equal(paginaDe(A, null, 'https://marco.test/'), A, 'un marco de otra web sigue siendo de la pestaña');
  assert.equal(paginaDe('ruster://inicio/', null, B), B, 'desde una página interna vale quien la pide');
  assert.equal(paginaDe('', null, ''), '');
});
test('yendo a otra web, lo que ya pide la nueva no se juzga como de la vieja', () => {
  assert.equal(paginaDe(A, B, 'https://b.test/'), B);
  assert.equal(paginaDe(A, B, 'https://a.test/uno'), A, 'lo que aún pide la vieja sigue siendo suyo');
  assert.equal(paginaDe(A, B, ''), A);
});
