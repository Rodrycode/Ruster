const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { enSuLugar, quizaInocente, noCarga } = require('./fake-electron').app('shield/decoys.js');

test('a lo que solo mira si se corta se le contesta; los datos se cortan', () => {
  for (const [u, tipo, si] of [
    ['https://red.test/prebid.js?v=1', 'xhr', true],
    ['https://red.test/', 'xhr', true],
    ['https://red.test/datos.json', 'xhr', false],
    ['https://red.test/datos?f=a.js', 'xhr', false],
    ['https://red.test/foto.gif', 'image', true],
    ['https://red.test/ads.js', 'script', true],
    ['https://cdn.taboola.com/x/loader.js', 'script', true],
    ['https://red.test/medidor.js', 'script', false],
    ['https://red.test/ads.js', 'subFrame', false],
  ])
    assert.equal(!!enSuLugar(u, tipo), si, `${tipo} ${u}`);
});
test('solo se lee aparte un guion de la propia web con nombre de anuncio', () => {
  const web = 'https://www.periodico.test/';
  assert.equal(quizaInocente('https://js.periodico.test/ads.js', web, 'script'), true);
  assert.equal(quizaInocente('https://otra.test/ads.js', web, 'script'), false);
  assert.equal(quizaInocente('https://js.periodico.test/menu.js', web, 'script'), false);
  assert.equal(quizaInocente('https://js.periodico.test/ads.js', web, 'xhr'), false);
});
test('un guion que carga algo no es inocente', () => {
  assert.equal(noCarga('// anuncios: https://web.test\nwindow.canRunAds = true;'), true);
  for (const t of [
    '',
    ' ',
    'x'.repeat(2000),
    "a.src = 'https://red.test/a.js'",
    "document.createElement('script')",
    "fetch('/a')",
    'eval(x)',
  ])
    assert.equal(noCarga(t), false, t.slice(0, 40));
});
