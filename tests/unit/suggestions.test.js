const { test, beforeEach } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const D = app('storage/data.js'),
  C = app('storage/columns.js'),
  F = app('storage/suggestions.js'),
  M = app('storage/search-engines.js');
const G = q => 'https://www.google.com/search?q=' + encodeURIComponent(q) + '&sca_esv=1',
  textos = t => F.busquedas(t).map(x => x.texto),
  filas = (t, c = true) => F.sugiere(t, c).filas.map(f => [f.tipo, f.url || f.texto]);
beforeEach(() => {
  Object.assign(D.datos(), { historial: [], columnas: null, paginas: [], buscador: 'Google', propios: M.DE_SERIE });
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
  assert.deepEqual(textos('gato'), ['gato azul', 'Gatos', 'gato negro']);
  assert.equal(D.deBusqueda('https://duckduckgo.com/?q=hola'), 'hola');
  assert.equal(D.deBusqueda('https://duckduckgo.com/about?q=hola'), '');
  assert.equal(D.deBusqueda('nada'), '');
});
test('quitar una fila la borra del historial, y solo a ella', () => {
  for (const q of ['gatos', 'Gatos', 'gatera']) D.visita(G(q), q);
  D.visita('https://gatos.test/', 'Gatos');
  D.visita('https://gatos.test/dos', 'Gatos dos');
  F.olvida({ tipo: 'antes', texto: 'gatos' });
  assert.deepEqual(textos('gat'), ['gatera']);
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

// --- Pestañas abiertas ---
const P = (id, titulo, url, visto = 0) => ({ id, titulo, url, visto }),
  conPestanas = (t, abiertas, mas) => F.sugiere(t, true, { abiertas, ...mas }).filas;
test('las pestañas se encuentran por palabras, sin mirar tildes ni mayúsculas', () => {
  const l = [
    P(1, 'Guía de Málaga', 'https://viajes.test/malaga', 1),
    P(2, 'Correo', 'https://correo.test/', 2),
    P(3, 'Mapa de la guía', 'https://mapas.test/', 3),
  ];
  const ids = t => F.abiertasCon(t, l).map(x => x.id);
  assert.deepEqual(ids('malaga guia'), [1]);
  assert.deepEqual(ids('GUÍA'), [1, 3], 'delante, la que empieza así');
  assert.deepEqual(ids('correo.test'), [2]);
  assert.deepEqual(ids('nada'), []);
  assert.deepEqual(ids(' '), []);
  assert.equal(F.abiertasCon('a', [P(1, 'A', 'https://a.test/'), P(2, 'A', 'https://a.test/')]).length, 1);
});
test('la primera fila nunca es saltar, y no se repite con el historial', () => {
  D.visita('https://viajes.test/malaga', 'Guía de Málaga');
  D.visita('https://otra.test/', 'Otra guía');
  const l = [P(7, 'Guía de Málaga', 'https://viajes.test/malaga')],
    r = conPestanas('guia', l);
  assert.deepEqual(
    r.map(f => f.tipo),
    ['busca', 'pestana'],
    'el historial sí mira las tildes',
  );
  assert.deepEqual(
    conPestanas('guía', l).map(f => [f.tipo, f.url || f.texto]),
    [
      ['busca', 'guía'],
      ['pestana', 'https://viajes.test/malaga'],
      ['web', 'https://otra.test/'],
    ],
  );
  // Completándose sola sale una vez: Intro la carga y desde ella se puede saltar.
  const c = conPestanas('viajes', l);
  assert.deepEqual([c[0].tipo, c[0].pestana, c[0].va], ['web', 7, 'https://viajes.test/malaga']);
  assert.equal(c.filter(f => f.url === 'https://viajes.test/malaga').length, 1);
});
test('en una privada, solo sus pestañas y los atajos', () => {
  D.visita('https://gatos.test/', 'Gatos');
  D.visita(G('gatos'), 'gatos');
  assert.deepEqual(conPestanas('gat', [], { privada: true }), []);
  assert.deepEqual(
    conPestanas('gat', [P(1, 'Gatera', 'https://g.test/')], { privada: true }).map(f => f.tipo),
    ['busca', 'pestana'],
  );
  assert.deepEqual(
    conPestanas('w gat', [], { privada: true }).map(f => [f.tipo, f.en]),
    [
      ['busca', 'Wikipedia'],
      ['busca', undefined],
    ],
  );
});

// --- Buscadores con atajo ---
const W = 'https://es.wikipedia.org/w/index.php?search=';
test('atajo, espacio y texto', () => {
  assert.equal(D.direccion('w gato'), W + 'gato');
  assert.equal(D.direccion('  W  gato negro & más $& %s '), W + encodeURIComponent('gato negro & más $& %s'));
  assert.equal(D.direccion('w gato', true), W + 'gato', 'con Tor, ahí también');
  assert.match(D.direccion('gato w', true), /duckduckgogg.*\.onion/);
  for (const t of ['w', 'w ', 'wgato', 'x gato', 'el w gato'])
    assert.equal(D.direccion(t), 'https://www.google.com/search?q=' + encodeURIComponent(t.trim()), t);
  assert.equal(D.direccion('w.test'), 'https://w.test/');
  assert.equal(D.esDireccion('w gato'), false);
  assert.equal(D.esDireccion('w.test'), true);
});
test('con un atajo se dice dónde, y se puede buscar tal cual', () => {
  const [a, b] = F.sugiere('y si llueve', true).filas;
  assert.deepEqual([a.tipo, a.texto, a.en, a.va], ['busca', 'si llueve', 'YouTube', 'y si llueve']);
  assert.deepEqual([b.texto, b.en, b.va], ['y si llueve', undefined, D.busca('y si llueve')]);
  assert.match(F.sugiere('y si llueve', true, { privada: true, tor: true }).filas[1].va, /\.onion/);
});
test('lo buscado en uno propio se reconoce y se repite ahí', () => {
  D.visita('https://www.youtube.com/results?search_query=gatos', 'gatos - YouTube');
  D.visita('https://www.youtube.com/watch?v=1', 'Un vídeo de gatos');
  assert.equal(D.deBusqueda('https://www.youtube.com/results?search_query=gatos&sp=x'), 'gatos');
  const l = F.sugiere('gat', true).filas,
    x = l.find(f => f.tipo === 'antes');
  assert.deepEqual([x.texto, x.en, x.va], ['gatos', 'YouTube', 'https://www.youtube.com/results?search_query=gatos']);
  assert.ok(!l.some(f => f.tipo === 'web' && /results/.test(f.url)));
  assert.ok(l.some(f => /watch/.test(f.url)));
});
test('uno propio puede ser el principal, y al quitarlo vuelve Google', () => {
  assert.equal(D.ponBuscador({ nombre: 'RAE', atajo: 'rae', url: 'dle.rae.es/%s' }), '');
  D.datos().buscador = 'RAE';
  assert.equal(D.direccion('uña'), 'https://dle.rae.es/u%C3%B1a');
  assert.equal(D.esDireccion('uña'), false);
  assert.match(D.direccion('uña', true), /\.onion/);
  assert.equal(D.ponBuscador({ antes: 'RAE', nombre: 'Diccionario', atajo: 'd', url: 'https://dle.rae.es/%s' }), '');
  assert.equal(D.datos().buscador, 'Diccionario', 'al cambiarle el nombre lo sigue siendo');
  assert.equal(D.direccion('d uña'), 'https://dle.rae.es/u%C3%B1a');
  D.quitaBuscador('Diccionario');
  assert.equal(D.datos().buscador, 'Google');
  assert.equal(D.propios().length, 2);
  assert.equal(M.DE_SERIE.length, 2);
});
test('los que no valen', () => {
  const mal = x => D.ponBuscador({ nombre: 'Nuevo', atajo: 'n', url: 'https://n.test/?q=%s', ...x });
  for (const [x, por] of [
    [{ nombre: ' ' }, /nombre/],
    [{ nombre: 'google' }, /Ya hay/],
    [{ nombre: 'wikipedia' }, /Ya hay/],
    [{ atajo: 'W' }, /Wikipedia/],
    [{ atajo: 'a b' }, /atajo/],
    [{ atajo: 'a.b' }, /atajo/],
    [{ atajo: '' }, /atajo/],
    [{ url: 'https://n.test/' }, /%s una vez/],
    [{ url: 'https://n.test/%s?q=%s' }, /%s una vez/],
    [{ url: 'https://%s.test/' }, /detrás/],
    [{ url: 'https://%s@n.test/' }, /detrás/],
    [{ url: 'javascript:alert("%s")' }, /https/],
    [{ url: 'file:///%s' }, /https/],
    [{ url: 'ruster://ajustes/%s' }, /https/],
    [{ url: 'https://' + '%s' }, /detrás|no vale/],
  ])
    assert.match(mal(x), por, JSON.stringify(x));
  assert.equal(D.propios().length, 2);
  assert.equal(mal({}), '');
});
