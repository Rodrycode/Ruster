const { test, beforeEach } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const D = app('storage/data.js'),
  C = app('storage/columns.js');
const u = n => `https://${n}.test/`,
  columna = id => C.todas().find(c => c.id === id),
  urls = id => columna(id).paginas.map(p => p.url),
  pon = (a, ...l) => l.forEach(n => C.pon({ url: u(n), titulo: n, a }));
beforeEach(() => {
  Object.assign(D.datos(), { historial: [], columnas: null, paginas: [], vistaInicio: {} });
  delete D.datos().favoritos;
});

test('las tres de serie, y los favoritos de antes en Marcadores', () => {
  D.datos().favoritos = [
    { url: u('a'), titulo: 'A' },
    { url: u('b'), titulo: 'B' },
  ];
  assert.deepEqual(
    C.todas().map(c => c.nombre),
    ['Historial', 'Más visitado', 'Marcadores'],
  );
  assert.deepEqual(
    C.marcadores().map(x => [x.url, x.titulo]),
    [
      [u('a'), 'A'],
      [u('b'), 'B'],
    ],
  );
  assert.equal(D.datos().favoritos, undefined);
});
test('una página en varias columnas se guarda una vez, y no se repite en la misma', () => {
  const t = C.crea({ nombre: 'Trabajo' });
  pon('marcadores', 'a', 'a');
  pon(t, 'a');
  assert.equal(D.datos().paginas.length, 1);
  assert.deepEqual(urls('marcadores'), [u('a')]);
  assert.deepEqual(C.donde(u('a')), ['marcadores', t]);
  C.titula(u('a'), 'Mi título');
  assert.deepEqual(
    [columna('marcadores'), columna(t)].map(c => c.paginas[0].titulo),
    ['Mi título', 'Mi título'],
  );
  C.titula(u('a'), '');
  assert.equal(columna(t).paginas[0].titulo, 'a');
});
test('mover quita del origen; añadir, no; de las automáticas no sale nada', () => {
  const t = C.crea({ nombre: 'Trabajo' });
  D.visita(u('h'), 'H');
  const antes = JSON.stringify(D.datos().historial);
  pon('marcadores', 'a', 'b');
  C.pon({ url: u('a'), a: t, de: 'marcadores' });
  C.pon({ url: u('b'), a: t });
  C.pon({ url: u('h'), a: t, de: 'historial' });
  assert.deepEqual(urls('marcadores'), [u('b')]);
  assert.deepEqual(urls(t), [u('a'), u('b'), u('h')]);
  assert.deepEqual(urls('historial'), [u('h')]);
  assert.equal(JSON.stringify(D.datos().historial), antes);
  assert.equal(C.pon({ url: u('a'), a: 'historial' }), false);
  assert.equal(C.pon({ url: 'javascript:alert(1)', a: t }), false);
});
test('orden a mano, en un sitio concreto; ordenar de otra forma no lo pierde', () => {
  pon('marcadores', 'c', 'a', 'b');
  C.pon({ url: u('b'), a: 'marcadores', de: 'marcadores', antes: u('c') });
  assert.deepEqual(urls('marcadores'), ['b', 'c', 'a'].map(u));
  C.ajusta('marcadores', { orden: 'nombre' });
  assert.deepEqual(urls('marcadores'), ['a', 'b', 'c'].map(u));
  C.ajusta('marcadores', { orden: 'manual' });
  assert.deepEqual(urls('marcadores'), ['b', 'c', 'a'].map(u));
  C.ajusta('marcadores', { orden: 'nombre' });
  C.pon({ url: u('a'), a: 'marcadores', de: 'marcadores', antes: null });
  assert.deepEqual(urls('marcadores'), ['b', 'c', 'a'].map(u));
  assert.equal(columna('marcadores').orden, 'manual');
  pon('marcadores', 'nueva');
  assert.deepEqual(urls('marcadores'), ['b', 'c', 'a', 'nueva'].map(u));
});
test('las fijadas van delante', () => {
  pon('marcadores', 'a', 'b', 'c');
  C.fija(u('c'), 'marcadores', true);
  assert.deepEqual(urls('marcadores'), ['c', 'a', 'b'].map(u));
  D.visita(u('x'), 'X');
  D.visita(u('y'), 'Y');
  C.fija(u('x'), 'historial', true);
  assert.deepEqual(urls('historial'), ['x', 'y'].map(u));
});
test('más visitado cuenta visitas, no recargas', () => {
  for (const n of ['a', 'b', 'a', 'b', 'a', 'c', 'c', 'c']) D.visita(u(n), n);
  assert.deepEqual(
    columna('frecuentes').paginas.map(p => [p.url, p.n]),
    [
      [u('a'), 3],
      [u('b'), 2],
      [u('c'), 1],
    ],
  );
  assert.deepEqual(urls('historial'), ['c', 'a', 'b'].map(u));
});
test('ocultar no toca el historial, y al borrarlo no queda rastro', () => {
  D.visita(u('a'), 'A');
  D.visita(u('b'), 'B');
  C.quita(u('a'), 'historial');
  assert.deepEqual(urls('historial'), [u('b')]);
  assert.equal(D.datos().historial.length, 2);
  assert.equal(urls('frecuentes').length, 2);
  C.ensenaOcultas('historial');
  assert.equal(urls('historial').length, 2);
  C.quita(u('a'), 'historial');
  C.titula(u('b'), 'Otro');
  D.datos().historial = [];
  C.olvidaVisitas();
  assert.ok(!/[ab]\.test/.test(JSON.stringify(D.datos())));
  while (C.deshace());
  assert.ok(!/[ab]\.test/.test(JSON.stringify(D.datos())), 'deshacer tampoco lo devuelve');
});
test('eliminar y vaciar columnas, y deshacerlo sin perder el aspecto', () => {
  const t = C.crea({ nombre: 'Trabajo', color: '#ff0000' });
  pon('marcadores', 'a');
  pon(t, 'a', 'b');
  assert.equal(C.elimina('marcadores'), false);
  C.elimina(t);
  assert.deepEqual(urls('marcadores'), [u('a')]);
  C.ajusta('marcadores', { color: '#123456' });
  C.deshace();
  assert.deepEqual(urls(t), [u('a'), u('b')]);
  assert.equal(columna('marcadores').color, '#123456');
  C.vacia(t);
  assert.deepEqual(urls(t), []);
  C.deshace();
  assert.equal(urls(t).length, 2);
  C.mueve(t, 'historial');
  assert.equal(C.todas()[0].id, t);
});
test('cada columna lleva un color distinto, y todas el mismo ancho mientras no se cambie el de una', () => {
  D.datos().columnas = null;
  C.todas();
  D.datos().columnas[1].color = ''; // Las que se crearon antes de que lo hubiera.
  for (let i = 0; i < 5; i++) C.crea({ nombre: 'C' + i });
  assert.equal(new Set(C.todas().map(c => c.color)).size, 8);
  C.ajusta('marcadores', { ancho: 5000 });
  assert.deepEqual([columna('marcadores').ancho, columna('historial').ancho], [900, 0]);
  C.iguala();
  assert.ok(C.todas().every(c => c.ancho === 0));
});
test('el buscador mira en todas y dice dónde está cada una', () => {
  const t = C.crea({ nombre: 'Trabajo' });
  D.visita('https://uno.test/informe', 'Cuentas del año');
  C.pon({ url: u('cuentas'), titulo: 'Banco', a: t });
  const r = C.busca('cuentas');
  assert.deepEqual(
    r.map(x => [x.url, x.en]),
    [
      [u('cuentas'), [t]],
      ['https://uno.test/informe', ['historial', 'frecuentes']],
    ],
  );
  assert.equal(C.busca('uno.test').length, 1);
  assert.equal(C.busca('  ').length, 0);
});
test('sacarlas y traerlas a otro equipo junta sin perder ni repetir', () => {
  const t = C.crea({ nombre: 'Trabajo', icono: 'maletin', color: '#112233' });
  pon(t, 'a', 'b');
  C.fija(u('b'), t, true);
  C.titula(u('a'), 'Propio');
  D.visita(u('secreta'), 'S');
  C.quita(u('secreta'), 'historial');
  C.ponVista({ densidad: 'amplia', fondo: 'bosque' });
  C.ponVista({ fondo: 'inventado' });
  const f = C.saca();
  assert.ok(!f.includes('secreta'));
  Object.assign(D.datos(), { columnas: null, paginas: [], vistaInicio: {} });
  pon('marcadores', 'z', 'a');
  assert.equal(C.trae(f), 2);
  assert.equal(C.trae(f), 0);
  assert.deepEqual(urls(t), [u('b'), u('a')]);
  assert.equal(columna(t).paginas[1].titulo, 'Propio');
  assert.deepEqual(
    [columna(t).icono, columna(t).color, C.vista().densidad, C.vista().fondo],
    ['maletin', '#112233', 'amplia', 'bosque'],
  );
  assert.deepEqual(urls('marcadores'), [u('z'), u('a')]);
  for (const x of ['', '{}', '[]', '{"ruster":"columnas","columnas":[null,{"id":1}],"paginas":[null]}'])
    assert.ok(!C.trae(x), x);
});

test('las webs más visitadas: ocho, juntando sus páginas y sin las ocultas', () => {
  for (let i = 0; i < 10; i++) for (let v = 0; v <= i; v++) D.visita(`https://web${i}.test/${v}`, 'Página');
  D.visita('http://www.otra.test/vieja', 'Vieja');
  for (let i = 0; i < 20; i++) D.visita('https://otra.test/' + i, 'Nueva');
  D.visita('http://localhost:3000/', 'Uno');
  D.visita('https://web9.test/oculta', 'Oculta');
  for (let i = 0; i < 10; i++) C.quita(`https://web9.test/${i}`, 'frecuentes');
  const l = C.webs();
  assert.deepEqual(
    l.map(p => p.titulo),
    ['otra.test', 'web8.test', 'web7.test', 'web6.test', 'web5.test', 'web4.test', 'web3.test', 'web2.test'],
  );
  assert.equal(l[0].url, 'https://otra.test/');
  assert.ok(C.webs(99).some(p => p.titulo === 'localhost:3000'));
});
