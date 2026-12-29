const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');

// Quien ya tenía su lista en la 0.9.0: se le añade lo nuevo sin tocar ni enseñar nada de lo suyo.
test('una lista de la 0.9.0 recibe las categorías nuevas y lo suyo sigue igual y oculto', () => {
  const suya = [
    { url: 'https://uno.test/', modo: 'tor', escudo: false, cat: '@adultos' },
    { url: 'https://dos.test/', modo: 'incognito', escudo: true, cat: 'Mías' },
    { url: 'https://www.netflix.com/', modo: 'incognito', escudo: true, cat: '@otras' },
  ];
  fs.writeFileSync(
    path.join(carpeta, 'datos.json'),
    JSON.stringify({
      listaMayores: suya,
      mayores: false,
      historial: [
        { url: 'https://www.filmin.es/', titulo: 'Filmin', t: Date.now() },
        { url: 'https://dos.test/x', titulo: 'no', t: Date.now() },
      ],
    }),
  );
  const D = app('storage/data.js'),
    d = D.datos();
  assert.deepEqual(d.listaMayores.slice(0, 3), suya);
  assert.equal(d.listaMayores.filter(x => /netflix/.test(x.url)).length, 1, 'la que ya tenía no se repite');
  assert.ok(d.listaMayores.length > 80);
  assert.deepEqual([...d.catsOcultas].sort(), ['@otras', 'Mías']);
  assert.ok(suya.every(x => D.oculta(x)));
  assert.equal(D.desvia('https://dos.test/'), null, 'oculta, no desvía');
  assert.ok(D.reservada('https://dos.test/') && D.reservada('https://www.netflix.com/'), 'y sigue sin dejar rastro');
  assert.ok(!D.reservada('https://www.filmin.es/'));
  assert.ok(/filmin/.test(JSON.stringify(d.historial)), 'el historial de las nuevas no se borra');
  assert.ok(!/dos\.test/.test(JSON.stringify(d.historial)));
  d.mayores = true;
  assert.equal(D.desvia('https://dos.test/').modo, 'incognito');
  const n = d.listaMayores.length;
  D.datos();
  assert.equal(d.listaMayores.length, n);
});
test('las webs de serie son direcciones buenas, sin repetir y con su categoría en los dos idiomas', () => {
  const l = app('storage/data.js').deSerie(),
    { DE_TODOS } = app('storage/categories.js'),
    raiz = path.join(__dirname, '../../app/i18n');
  assert.equal(new Set(l.map(x => x.url)).size, l.length);
  for (const x of l) assert.equal(new URL(x.url).href, x.url);
  for (const n of ['es', 'en']) {
    const t = JSON.parse(fs.readFileSync(path.join(raiz, n + '.json'), 'utf8'));
    for (const k of [...DE_TODOS, ...l.map(x => x.cat)]) assert.ok(t['privado.cat.' + k.slice(1)], n + k);
  }
});
