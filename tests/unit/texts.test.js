const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron');
const electron = require('electron'),
  I = app('i18n'),
  textoDe = I.t;
const archivo = path.join(carpeta, 'idioma'),
  datos = path.join(carpeta, 'datos.json');
/// Como si se abriera Ruster en un equipo con esos idiomas.
const abre = (...sistema) => {
  electron.app.getPreferredSystemLanguages = () => sistema;
  return I.arranca();
};

test('los dos idiomas tienen las mismas claves y huecos, y todas las que se usan existen', async () => {
  const { revisa } = await import('../../scripts/texts.mjs');
  assert.deepEqual(revisa().fallos, []);
});
test('un texto escrito en el código se nota, aunque sea corto y sin tildes', async () => {
  const { pareceTexto } = await import('../../scripts/texts.mjs');
  for (const x of ['Ya puedes enviarlo', 'No existe', '(sin usuario)', 'Dormida', 'quedan ', '¡Pío!'])
    assert.ok(pareceTexto(x), x);
  for (const x of ['menu-hace', 'CmdOrCtrl+T', 'Ctrl', 'Wikipedia', 'comun.abrir', '#c .des'])
    assert.ok(!pareceTexto(x), x);
});
test('se elige el primero del sistema que Ruster tenga', () => {
  assert.equal(I.elige(['es-MX']), 'es');
  assert.equal(I.elige(['en-GB']), 'en');
  assert.equal(I.elige(['ca-ES', 'es-ES', 'en']), 'es');
  assert.equal(I.elige(['fr-FR']), 'en');
  assert.equal(I.elige([]), 'en');
  assert.equal(I.elige(['constructor', 'ES_ar']), 'es');
});
test('mientras esté apagado, siempre en español y sin guardar nada', t => {
  t.after(() => (I.mandos.listo = antes));
  const antes = I.mandos.listo;
  I.mandos.listo = false;
  assert.equal(abre('en-US'), 'es');
  assert.equal(textoDe('comun.cancelar'), 'Cancelar');
  assert.ok(!fs.existsSync(archivo));
});
test('la primera vez se mira el sistema y se guarda; después manda lo guardado', t => {
  const antes = I.mandos.listo;
  t.after(() => {
    I.mandos.listo = antes;
    fs.rmSync(archivo, { force: true });
    fs.rmSync(datos, { force: true });
    I.pon('es');
  });
  I.mandos.listo = true;
  assert.equal(abre('fr-FR', 'en-GB', 'es-ES'), 'en-GB');
  assert.equal(fs.readFileSync(archivo, 'utf8'), 'en\n');
  assert.equal(textoDe('comun.cancelar'), 'Cancel');
  assert.equal(textoDe.fecha(new Date(2026, 11, 27), { day: 'numeric', month: 'long' }), '27 December');
  // Cambiar luego el idioma del equipo no cambia Ruster.
  assert.equal(abre('es-MX', 'es'), 'en');
  assert.ok(I.guarda('es'));
  assert.equal(abre('en-US', 'es-MX'), 'es-MX');
  assert.ok(!I.guarda('fr') && !I.guarda('__proto__') && !I.guarda('../x'));
  assert.equal(I.guardado(), 'es');
  // Un archivo estropeado cuenta como si no estuviera.
  fs.writeFileSync(archivo, '\0\0');
  assert.equal(abre('en-US'), 'en-US');
  // Quien ya usaba Ruster sigue en español, tenga el equipo en lo que lo tenga.
  fs.rmSync(archivo);
  fs.writeFileSync(datos, '{}');
  assert.equal(abre('en-US'), 'es');
  assert.equal(I.guardado(), 'es');
});
test('huecos, plurales y números', () => {
  const T = app('i18n/t.js')();
  T.pon({
    idioma: 'en',
    locale: 'en-US',
    textos: { uno: '“{nombre}” on {web}', n: { one: '{n} tab', other: '{n} tabs' }, solo: 'a {b} c' },
  });
  // Lo que venga de una web no se vuelve a mirar: ni como hueco ni como `$&`.
  assert.equal(T('uno', { nombre: '{web} $& $1', web: '<b>' }), '“{web} $& $1” on <b>');
  assert.deepEqual(
    ['0 tabs', '1 tab', '1,234 tabs'],
    [0, 1, 1234].map(n => T('n', { n })),
  );
  assert.equal(T('solo', { toString: 1 }), 'a {b} c');
  assert.deepEqual(T.partes('uno', { nombre: 'x', web: 7 }), ['“', 'x', '” on ', '7']);
  assert.equal(T('constructor'), 'constructor', 'sin texto sale la clave');
});
test('los textos no pueden cerrar el guion de una página', () => {
  const S = app('pages/serve.js'),
    p = I.paquete();
  p.textos['comun.cancelar'] = '</script><script>alert(1)</script>';
  const html = S.monta('historial');
  I.pon('es');
  assert.ok(!html.includes('alert(1)</script>') && html.includes('\\u003c/script>'));
});
test('las categorías guardadas con su nombre pasan a clave, y las del usuario se quedan', () => {
  const { categoria, convierte } = app('storage/categories'),
    l = [{ cat: 'Pornografía' }, { cat: 'Apuestas' }, { cat: 'Otras' }, { cat: 'Mías' }, {}, null];
  assert.ok(convierte(l));
  assert.deepEqual(
    l.map(x => x?.cat),
    ['@adultos', '@apuestas', '@otras', 'Mías', undefined, undefined],
  );
  assert.ok(!convierte(l) && !convierte(undefined), 'la segunda vez no hay nada que cambiar');
  assert.deepEqual(['Apuestas', '@adultos', ' Cine ', '@nada', '', '@'].map(categoria), [
    '@apuestas',
    '@adultos',
    'Cine',
    'nada',
    '@otras',
    '@otras',
  ]);
});
test('las columnas de serie se traducen, salvo las que tengan otro nombre', t => {
  t.after(() => I.pon('es'));
  const D = app('storage/data.js'),
    C = app('storage/columns.js'),
    d = D.datos();
  d.columnas = [
    { id: 'historial', tipo: 'historial', nombre: 'Historial', fijas: [], ocultas: [] },
    { id: 'frecuentes', tipo: 'frecuentes', nombre: 'Lo de siempre', fijas: [], ocultas: [] },
    { id: 'marcadores', tipo: 'propia', nombre: 'Marcadores', orden: 'manual', paginas: [] },
    { id: 'x1', tipo: 'propia', nombre: 'Marcadores', orden: 'manual', paginas: [] },
  ];
  I.pon('en');
  assert.deepEqual(
    C.todas().map(c => c.nombre),
    ['History', 'Lo de siempre', 'Bookmarks', 'Marcadores'],
  );
  I.pon('es');
  assert.deepEqual(
    C.todas().map(c => c.nombre),
    ['Historial', 'Lo de siempre', 'Marcadores', 'Marcadores'],
  );
  d.columnas = null;
});
