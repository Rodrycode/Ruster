const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { enSuLugar, delReproductor, quizaInocente, noCarga } = require('./fake-electron').app('shield/decoys.js');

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
test('el gestor de anuncios de un reproductor no se queda vacío: contesta que no hay', () => {
  const vm = require('node:vm'),
    corre = (url, w) => {
      const m = /base64,(.*)$/s.exec(enSuLugar(url, 'script'));
      vm.runInNewContext(Buffer.from(m[1], 'base64').toString(), w);
      return w;
    };
  const w = {};
  w.window = w;
  corre('https://imasdk.googleapis.com/js/sdkloader/ima3.js?x=1', w);
  for (const n of ['AdDisplayContainer', 'AdsLoader', 'AdsRequest', 'ImaSdkSettings'])
    assert.equal(typeof w.google.ima[n], 'function', n);
  // Con lo que la web dejó en cola antes de que cargara, y con lo que pide después.
  const a = { console, avisos: [] };
  a.window = a;
  a.apstag = { _Q: [['f', [{}, x => a.avisos.push(['antes', x.length])]]] };
  corre('https://c.amazon-adsystem.com/aax2/apstag.js', a);
  a.apstag.fetchBids({}, x => a.avisos.push(['después', x.length]));
  assert.deepEqual(JSON.parse(JSON.stringify(a.avisos)), [
    ['antes', 0],
    ['después', 0],
  ]);
});
test('la web que mira si existe su red de anuncios la encuentra, sin anuncios', async () => {
  const vm = require('node:vm'),
    w = {};
  w.window = w;
  for (const u of [
    'https://m.servedby-buysellads.com/monetization.js',
    'https://cdn.carbonads.com/carbon.js?serve=ABC&placement=webtest',
    'https://media.ethicalads.io/media/client/ethicalads.min.js',
  ])
    vm.runInNewContext(Buffer.from(enSuLugar(u, 'script').split('base64,')[1], 'base64').toString(), w);
  w._bsa.init('default', 'ZONA', 'placement:webtest');
  w._carbonads.refresh();
  w.ethicalads.reload();
  assert.equal((await w.ethicalads.wait).length, 0);
  // Solo esos guiones: lo demás de esas redes se corta como siempre.
  assert.equal(enSuLugar('https://srv.carbonads.net/ads/ABC.json', 'xhr'), '');
  assert.equal(enSuLugar('https://otra.test/carbon.js', 'script'), '');
});
test('lo que hace sitio a los anuncios en el reproductor pasa; los anuncios, no', () => {
  for (const [u, tipo, si] of [
    ['https://web.test/plugins/videojs-contrib-ads.min.js?v=2', 'script', true],
    ['https://web.test/player/videojs.ads.css', 'stylesheet', true],
    ['https://web.test/videojs-contrib-ads.min.js', 'xhr', false],
    ['https://red.test/ads.js', 'script', false],
    ['https://red.test/a.js?u=/videojs-contrib-ads.js', 'script', false],
  ])
    assert.equal(delReproductor(u, tipo), si, u);
});
