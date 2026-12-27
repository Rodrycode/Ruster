const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron');
const I = app('i18n/index.js');
/// Los nombres de los idiomas se preparan una vez, porque Ruster solo cambia de idioma al reiniciar: cada caso, con el módulo nuevo.
const con = (idioma, locale) => {
  delete require.cache[require.resolve('../../app/language/translate.js')];
  I.pon(idioma, [locale]);
  return app('language/translate.js');
};
const sin = { skip: !require('node:zlib').zstdDecompress };

test('en español se traduce al español, pasando por el inglés', sin, () => {
  const T = con('es', 'es-ES');
  assert.equal(T.destino(), 'es');
  assert.deepEqual(T.pasos('fr'), ['fr-en', 'en-es']);
  assert.deepEqual(T.pasos('en'), ['en-es']);
  assert.equal(T.pasos('es'), null);
  assert.equal(T.pieza('fr-en'), 'Traducir del francés al inglés');
  assert.equal(T.nombre('nb'), 'noruego');
});
test('en inglés se traduce al inglés, también del español, y los nombres salen en inglés', sin, () => {
  const T = con('en', 'en-GB');
  assert.equal(T.destino(), 'en');
  assert.deepEqual(T.pasos('es'), ['es-en']);
  assert.deepEqual(T.pasos('fr'), ['fr-en']);
  assert.equal(T.pasos('en'), null);
  assert.equal(T.nombre('es'), 'Spanish');
  assert.equal(T.nombre('zh-Hant'), 'Traditional Chinese');
  assert.equal(T.pieza('es-en'), 'Spanish to English translation');
  assert.equal(T.pieza('voz-de'), 'Captions in German');
  const l = T.idiomas();
  assert.ok(l.some(x => x.l === 'es') && !l.some(x => x.l === 'en'));
  assert.deepEqual(
    l.map(x => x.nombre),
    l.map(x => x.nombre).sort((a, b) => a.localeCompare(b, 'en')),
  );
  I.pon('es');
});
