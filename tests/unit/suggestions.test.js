const { test, beforeEach } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const D = app('storage/data.js'),
  C = app('storage/columns.js'),
  F = app('storage/suggestions.js');
const G = q => 'https://www.google.com/search?q=' + encodeURIComponent(q) + '&sca_esv=1',
  filas = (t, c = true) => F.sugiere(t, c).filas.map(f => [f.tipo, f.url || f.texto]);
beforeEach(() => {
  Object.assign(D.datos(), { historial: [], columnas: null, paginas: [], buscador: 'Google' });
});

test('completa solo si empieza igual', () => {
  const u = 'https://www.youtube.com/@canal';
  assert.equal(F.completa('you', u), 'youtube.com/@canal');
  assert.equal(F.completa('YouT', u), 'YouTube.com/@canal', 'lo tecleado no se cambia');
  assert.equal(F.completa('www.you', u), 'www.youtube.com/@canal');
  assert.equal(F.completa('https://you', u), 'https://youtube.com/@canal');
  assert.equal(F.completa('you', 'https://youtube.com/'), 'youtube.com');
  for (const t of ['tube', 'you tube', 'http://you', 'https://', 'www.', '']) assert.equal(F.completa(t, u), '', t);
  assert.equal(F.completa('www.a', 'https://a.test/'), '', 'sin www, no se inventa');
});
test('completando: la página, buscar, lo buscado antes y el resto', () => {
  D.visita(G('youtube música'), 'youtube música - Buscar con Google');
  D.visita('https://otra.test/', 'Vista en YouTube');
  D.visita('https://www.youtube.com/@canal', 'Canal');
  assert.deepEqual(filas('you'), [
    ['web', 'https://www.youtube.com/@canal'],
    ['busca', 'you'],
    ['antes', 'youtube música'],
    ['web', 'https://otra.test/'],
  ]);
  assert.equal(F.sugiere('you', true).completa, 'youtube.com/@canal');
  // Al borrar no se completa: lo primero es lo escrito.
  assert.deepEqual(filas('you', false)[0], ['busca', 'you']);
  assert.equal(F.sugiere('you', false).completa, '');
});
test('una dirección escrita entera va donde dice', () => {
  D.visita('https://a.test/larga', 'Larga');
  D.visita('https://a.test/larga', 'Larga');
  assert.deepEqual(filas('a.test')[0], ['ir', 'a.test'], 'no se alarga con una de sus páginas');
  assert.equal(F.sugiere('a.test/l', true).completa, 'a.test/larga');
  D.visita('https://a.test/', 'A');
  assert.deepEqual(filas('a.test')[0], ['web', 'https://a.test/']);
  assert.ok(!filas('a.test').some(f => f[0] === 'ir'), 'y no se repite');
  assert.deepEqual(filas('nunca.test'), [['ir', 'nunca.test']]);
  assert.equal(filas('magnet:?xt=urn:btih:1')[0][0], 'ir');
  assert.deepEqual(filas('  '), []);
});
test('búsquedas anteriores: sin repetir, las últimas y no la misma', () => {
  for (const q of ['gatos', 'gato negro', 'Gatos', 'gato', 'gato azul', 'gatera', 'perro']) D.visita(G(q), q);
  assert.deepEqual(F.busquedas('gato'), ['gato azul', 'Gatos', 'gato negro']);
  assert.equal(D.deBusqueda('https://duckduckgo.com/?q=hola'), 'hola');
  assert.equal(D.deBusqueda('https://duckduckgo.com/about?q=hola'), '');
  assert.equal(D.deBusqueda('nada'), '');
});
test('quitar una fila la borra del historial, y solo a ella', () => {
  for (const q of ['gatos', 'Gatos', 'gatera']) D.visita(G(q), q);
  D.visita('https://gatos.test/', 'Gatos');
  D.visita('https://gatos.test/dos', 'Gatos dos');
  F.olvida({ tipo: 'antes', texto: 'gatos' });
  assert.deepEqual(F.busquedas('gat'), ['gatera']);
  F.olvida({ tipo: 'web', url: 'https://gatos.test/' });
  assert.deepEqual(
    D.datos().historial.map(h => h.url),
    [G('gatera'), 'https://gatos.test/dos'],
  );
});
test('lo guardado no se puede quitar desde ahí', () => {
  C.pon({ url: 'https://gatos.test/', titulo: 'Gatos', a: 'marcadores' });
  D.visita('https://gatos.test/', 'Gatos');
  D.visita('https://gatera.test/', 'Gatera');
  const l = F.sugiere('gat', true).filas.filter(f => f.tipo === 'web');
  assert.deepEqual(
    l.map(f => [f.url, f.quitar]),
    [
      ['https://gatos.test/', false],
      ['https://gatera.test/', true],
    ],
  );
});
