const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { sinRepetir } = require('./fake-electron').app('network/languages');
const queda = (env, sistema = 'linux') => {
  sinRepetir(env, sistema);
  return env.LANGUAGE;
};

test('LANGUAGE sale del idioma que ya tenía el usuario, sin repetidos', () => {
  assert.equal(queda({ LANG: 'es_ES.UTF-8' }), 'es_ES:es:en');
  assert.equal(queda({ LANG: 'en_US.UTF-8' }), 'en_US:en');
  assert.equal(queda({ LANG: 'ca_ES.UTF-8@valencia' }), 'ca_ES:ca:en');
  assert.equal(queda({ LANG: 'es' }), 'es:en');
  assert.equal(queda({ LANG: 'es_ES.UTF-8', LC_ALL: 'fr_FR.UTF-8' }), 'fr_FR:fr:en');
});
test('no se toca si el usuario ya lo ha puesto, si no hay idioma o fuera de Linux', () => {
  assert.equal(queda({ LANG: 'es_ES.UTF-8', LANGUAGE: 'gl' }), 'gl');
  for (const LANG of ['C', 'C.UTF-8', 'POSIX', '', undefined]) assert.equal(queda({ LANG }), undefined, LANG);
  assert.equal(queda({ LANG: 'es_ES.UTF-8' }, 'darwin'), undefined);
});
