const { test, beforeEach } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const D = app('storage/data.js'),
  C = app('storage/columns.js');
const { leeFavoritos, escribeFavoritos } = app('storage/import-files.js');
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

test('las recientes: ocho, la última primero, sin repetir y sin las ocultas', () => {
  for (let i = 0; i < 12; i++) D.visita(u('p' + i), 'Página ' + i);
  D.visita(u('p5'), 'Página 5');
  C.quita(u('p11'), 'historial');
  C.titula(u('p10'), 'La mía');
  const l = C.recientes();
  assert.deepEqual(
    l.map(p => p.url),
    ['p5', 'p10', 'p9', 'p8', 'p7', 'p6', 'p4', 'p3'].map(u),
  );
  assert.equal(l[1].titulo, 'La mía');
});

const enCarpetas = () => {
  const n = new Map(C.carpetas().map(k => [k.id, k.nombre]));
  return C.marcadores().map(p => [p.url, n.get(p.carpeta) || '']);
};
test('carpetas: guardar en ellas, mover, renombrar y quitar', () => {
  pon('marcadores', 'a', 'b', 'c');
  const k = C.creaCarpeta('Trabajo'),
    z = C.creaCarpeta('Casa');
  assert.equal(C.creaCarpeta(' Trabajo '), k, 'con el mismo nombre es la misma');
  C.pon({ url: u('b'), a: 'marcadores', carpeta: k });
  C.pon({ url: u('c'), a: 'marcadores', carpeta: k, antes: u('b') });
  assert.deepEqual(enCarpetas(), [
    [u('a'), ''],
    [u('c'), 'Trabajo'],
    [u('b'), 'Trabajo'],
  ]);
  C.pon({ url: u('b'), a: 'marcadores' });
  assert.equal(enCarpetas()[2][1], 'Trabajo', 'guardarla otra vez no la saca');
  C.mueveCarpeta(z, k);
  C.nombraCarpeta(k, 'Oficina');
  assert.deepEqual(
    C.carpetas().map(x => x.nombre),
    ['Casa', 'Oficina'],
  );
  C.quitaCarpeta(k);
  assert.deepEqual(enCarpetas(), [
    [u('a'), ''],
    [u('c'), ''],
    [u('b'), ''],
  ]);
  C.deshace();
  assert.equal(enCarpetas()[1][1], 'Oficina', 'se puede deshacer');
  C.quitaCarpeta(k, true);
  assert.deepEqual(enCarpetas(), [[u('a'), '']]);
});
test('editar un marcador lo deja en su sitio, y no lo repite', () => {
  pon('marcadores', 'a', 'b', 'c');
  const k = C.creaCarpeta('Una');
  C.editaMarcador(u('b'), { titulo: 'Be', url: u('b2'), carpeta: k });
  assert.deepEqual(
    C.marcadores().map(p => [p.url, p.titulo, p.carpeta]),
    [
      [u('a'), 'a', undefined],
      [u('b2'), 'Be', k],
      [u('c'), 'c', undefined],
    ],
  );
  C.editaMarcador(u('c'), { titulo: 'Ce', url: u('a') });
  assert.deepEqual(urls('marcadores'), ['b2', 'a'].map(u));
  assert.equal(C.editaMarcador(u('a'), { titulo: 'x', url: 'javascript:alert(1)' }), false);
});
test('la página de Marcadores no pierde las carpetas', () => {
  pon('marcadores', 'a', 'b');
  const k = C.creaCarpeta('Una');
  C.pon({ url: u('a'), a: 'marcadores', carpeta: k });
  const l = C.marcadores();
  C.ponMarcadores([l[1], { ...l[0], url: u('a2') }]);
  assert.deepEqual(enCarpetas(), [
    [u('b'), ''],
    [u('a2'), 'Una'],
  ]);
  C.ponMarcadores([{ url: u('b'), titulo: 'b' }]);
  assert.equal(C.carpetas().length, 1);
});
test('exportar, borrar e importar deja las mismas carpetas', () => {
  pon('marcadores', 'a', 'b', 'c');
  const k = C.creaCarpeta('Uno & <dos>');
  C.pon({ url: u('b'), a: 'marcadores', carpeta: k });
  const antes = enCarpetas(),
    t = escribeFavoritos(C.marcadores(), C.carpetas()),
    otro = C.saca();
  for (const mete of [() => C.anade(leeFavoritos(t)), () => C.trae(otro)]) {
    Object.assign(D.datos(), { columnas: null, paginas: [] });
    assert.equal(mete(), 3);
    assert.deepEqual(new Map(enCarpetas()), new Map(antes));
  }
  assert.equal(C.trae(otro), 0, 'dos veces no repite nada');
  assert.equal(C.carpetas().length, 1);
});
test('un archivo de Chrome: la barra no es una carpeta, y las subcarpetas van a la de fuera', () => {
  const l = leeFavoritos(`<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
  <DT><H3 ADD_DATE="1" PERSONAL_TOOLBAR_FOLDER="true">Barra de marcadores</H3>
  <DL><p>
    <DT><A HREF="${u('suelta')}">Suelta</A>
    <DT><H3 ADD_DATE="1">Recetas</H3>
    <DL><p>
      <DT><A HREF="${u('sopa')}">Sopa</A>
      <DT><H3>Postres</H3>
      <DL><p><DT><A HREF="${u('flan')}">Flan</A></DL><p>
      <DT><A HREF="${u('pan')}">Pan</A>
    </DL><p>
    <DT><A HREF="${u('otra')}">Otra</A>
  </DL><p>
</DL><p>`);
  assert.deepEqual(
    l.map(x => [x.url, x.carpeta]),
    [
      [u('suelta'), undefined],
      [u('sopa'), 'Recetas'],
      [u('flan'), 'Recetas'],
      [u('pan'), 'Recetas'],
      [u('otra'), undefined],
    ],
  );
});

test('solo icono y cómo se abre: son del marcador, y no se pierden', () => {
  pon('marcadores', 'a', 'b', 'c');
  const k = C.creaCarpeta('Una'),
    de = x => {
      const m = C.marcadores().find(p => p.url === u(x));
      return [m.titulo, !!m.soloIcono, m.modo || ''];
    };
  C.editaMarcador(u('a'), { titulo: '', soloIcono: true, modo: 'tor' });
  assert.deepEqual(de('a'), ['a', true, 'tor'], 'el nombre no se pierde');
  assert.equal(C.modoDe(u('a')), 'tor');
  assert.deepEqual([...C.deTor()], [new URL(u('a')).origin]);
  C.pon({ url: u('a'), a: 'marcadores', antes: null, carpeta: k });
  assert.deepEqual(de('a'), ['a', true, 'tor'], 'al moverlo');
  C.editaMarcador(u('a'), { titulo: '', url: u('a9'), soloIcono: true });
  assert.deepEqual(de('a9').slice(1), [true, 'tor'], 'al cambiar la dirección');
  C.ponMarcadores(C.marcadores());
  assert.deepEqual(de('a9').slice(1), [true, 'tor'], 'desde la página Marcadores');
  C.ponMarcadores(C.marcadores().map(x => (x.url === u('a9') ? { ...x, url: u('a') } : x)));
  assert.deepEqual(de('a').slice(1), [true, 'tor'], 'y con otra dirección desde ella');
  const archivo = C.saca();
  C.editaMarcador(u('a'), { titulo: 'A', soloIcono: false, modo: '' });
  assert.deepEqual(de('a').slice(1), [false, '']);
  C.deshace();
  assert.deepEqual(de('a').slice(1), [true, 'tor'], 'se puede deshacer');
  C.vacia('marcadores');
  C.trae(archivo);
  assert.deepEqual(de('a').slice(1), [true, 'tor'], 'en el archivo de columnas');
  C.editaMarcador(u('b'), { titulo: 'b', soloIcono: 'sí', modo: 'raro' });
  assert.deepEqual(de('b'), ['b', false, ''], 'lo que no vale cuenta como vacío');
});
