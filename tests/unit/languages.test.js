const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { correctores, sinRepetir } = require('./fake-electron').app('network/languages');
const queda = (env, sistema = 'linux', idioma = '') => {
  sinRepetir(env, sistema, idioma);
  return env.LANGUAGE;
};

test('LANGUAGE sale del idioma que ya tenía el usuario, sin repetidos', () => {
  assert.equal(queda({ LANG: 'es_ES.UTF-8' }), 'es_ES:en');
  assert.equal(queda({ LANG: 'en_US.UTF-8' }), 'en_US');
  assert.equal(queda({ LANG: 'ca_ES.UTF-8@valencia' }), 'ca_ES:en');
  assert.equal(queda({ LANG: 'es' }), 'es:en');
  assert.equal(queda({ LANG: 'es_ES.UTF-8', LC_ALL: 'fr_FR.UTF-8' }), 'fr_FR:en');
});
test('no se toca si el usuario ya lo ha puesto, si no hay idioma o fuera de Linux', () => {
  assert.equal(queda({ LANG: 'es_ES.UTF-8', LANGUAGE: 'gl' }), 'gl');
  for (const LANG of ['C', 'C.UTF-8', 'POSIX', '', undefined]) assert.equal(queda({ LANG }), undefined, LANG);
  assert.equal(queda({ LANG: 'es_ES.UTF-8' }, 'darwin'), undefined);
});
test('el idioma elegido para Ruster va delante, y los del sistema siguen detrás', () => {
  const q = (env, idioma) => queda(env, 'linux', idioma);
  assert.equal(q({ LANG: 'es_ES.UTF-8' }, 'en'), 'en:es_ES');
  assert.equal(q({ LANG: 'en_US.UTF-8', LANGUAGE: 'en_US:es_ES:en' }, 'es'), 'es_ES:en_US:en');
  assert.equal(q({ LANG: 'C.UTF-8' }, 'es'), 'es');
  // Si ya era el primero, como siempre.
  assert.equal(q({ LANG: 'es_ES.UTF-8' }, 'es'), 'es_ES:en');
  assert.equal(q({ LANG: 'en_GB.UTF-8' }, 'en'), 'en_GB');
  assert.equal(q({ LANGUAGE: 'es_MX:en' }, 'es'), 'es_MX:en');
  // Ida y vuelta: al reiniciar se hereda lo de la vez anterior.
  assert.equal(q({ LANG: 'es_ES.UTF-8', LANGUAGE: 'en:es_ES' }, 'es'), 'es_ES:en');
});
test('el corrector lleva los dos, primero el elegido', () => {
  const hay = ['en-GB', 'en-US', 'es', 'es-ES', 'fr'];
  assert.deepEqual(correctores(hay, 'es'), ['es-ES', 'en-US']);
  assert.deepEqual(correctores(hay, 'en', 'en-GB'), ['en-GB', 'es-ES']);
  assert.deepEqual(correctores(['es', 'en-US'], 'en', 'en'), ['en-US', 'es']);
  assert.deepEqual(correctores([], 'en'), []);
});
