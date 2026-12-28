const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const L = require('../../app/shield/lists.js');
const HORA = 3600e3,
  DIA = 24 * HORA,
  ahora = Date.now();

test('cuándo toca renovar las listas', () => {
  assert.equal(L.toca({ mirado: ahora - 2 * HORA }, true, ahora), false, 'son de hoy');
  assert.equal(L.toca({ mirado: ahora - 25 * HORA }, true, ahora), true, 'un día y nadie usa el navegador');
  assert.equal(L.toca({ mirado: ahora - 25 * HORA }, false, ahora), false, 'un día, pero se está usando');
  assert.equal(L.toca({ mirado: ahora - 4 * DIA }, false, ahora), true, 'más de tres días, aunque se use');
  assert.equal(
    L.toca({ mirado: ahora - 4 * DIA, intento: ahora - HORA / 2 }, true, ahora),
    false,
    'se acaba de intentar',
  );
});

const fuente = (url, x = {}) => ({ title: 'x', default_enabled: true, sources: [{ url, format: 'Standard' }], ...x });
const BASICAS = ['easylist', 'easyprivacy'].map(n => fuente(`https://easylist.to/easylist/${n}.txt`));

test('del catálogo de Brave se coge lo que toca', () => {
  const urls = (l, ...a) => L.elegir([...BASICAS, ...l], ...a).map(x => x[1]);
  assert.equal(urls([], true).length, 2);
  assert.equal(urls([fuente('https://a.test/fr.txt', { default_enabled: false, langs: ['fr'] })], true).length, 2);
  assert.equal(urls([fuente('https://a.test/es.txt', { default_enabled: false, langs: ['es'] })], true).length, 3);
  assert.equal(urls([fuente('http://a.test/sin-cifrar.txt')], true).length, 2, 'solo https');
  const galletas = [fuente('https://a.test/c.txt', { title: 'Cookie notices' })];
  assert.equal(urls(galletas, true).length, 3);
  assert.equal(urls(galletas, false).length, 2, 'sin quitar los avisos de cookies');
});
test('si el catálogo cambia de forma, no se queda sin escudo', () => {
  assert.throws(() => L.elegir([fuente('https://a.test/otra.txt')], true), /ha cambiado de forma/);
});

test('bajar: guarda copia, pregunta por cambios y quita los retoques de quien no es de fiar', async t => {
  const c = fs.mkdtempSync(path.join(os.tmpdir(), 'listas-'));
  t.after(() => fs.rmSync(c, { recursive: true, force: true }));
  const relleno = '! nada\n'.repeat(20000),
    pedidas = [];
  const trae = async (u, o) => {
    pedidas.push([u, o.headers['If-None-Match']]);
    if (o.headers['If-None-Match']) return { status: 304, ok: false, headers: { get: () => null } };
    const texto =
      u === L.CATALOGO
        ? JSON.stringify(BASICAS)
        : `${relleno}a.com##+js(trusted-set-cookie, x)\na.com##+js(brave-x)\na.com##+js(noop)\n`;
    return { status: 200, ok: true, headers: { get: () => '"e1"' }, text: async () => texto };
  };
  const uno = await L.bajar(trae, c, { version: '1' });
  assert.equal(uno.cambia, true);
  assert.equal(uno.listas.length, 2);
  assert.ok(!uno.listas[0][1].includes('trusted-') && !uno.listas[0][1].includes('brave-x'));
  assert.ok(uno.listas[0][1].includes('+js(noop)'));
  L.guardaEstado(c, uno.estado);
  const dos = await L.bajar(trae, c, { version: '1' });
  assert.equal(dos.cambia, false, 'con 304 vale la copia');
  assert.ok(pedidas.slice(3).every(x => x[1] === '"e1"'));
  assert.equal((await L.bajar(trae, c, { version: '2' })).cambia, true, 'otro motor obliga a prepararlas otra vez');
});

test('los tuits y lo de Facebook insertados se ven; lo que sigue a la gente, no', () => {
  const { motor } = require('../../app/shield/engine.js'),
    m = motor(),
    lista = L.conInsertados(
      [
        '||platform.twitter.com^$third-party',
        '||connect.facebook.net^$third-party',
        '||platform.linkedin.com^$third-party',
        '@@||platform.twitter.com^$tag=twitter-embeds',
        '@@||connect.facebook.net^*/sdk.js$tag=fb-embeds',
        '@@||platform.linkedin.com^$tag=linked-in-embeds',
        '@@||connect.facebook.net/uno.js$script,tag=fb-embeds',
        '@@||connect.facebook.net/dos.js$tag=fb-embeds,script',
        'web.test##a[href*="tag="]',
      ].join('\n') + '\n',
    );
  assert.ok(m.abrir(m.construir([['g', lista]])));
  for (const [u, corta] of [
    ['https://platform.twitter.com/widgets.js', false],
    ['https://connect.facebook.net/es_ES/sdk.js', false],
    ['https://connect.facebook.net/uno.js', false],
    ['https://connect.facebook.net/dos.js', false],
    ['https://connect.facebook.net/en_US/fbevents.js', true],
    ['https://platform.linkedin.com/in.js', true],
  ])
    assert.equal(m.bloquea(u, 'https://web.test/', 'script'), corta, u);
  assert.match(lista, /web\.test##a\[href\*="tag="\]/);
});
test('los retoques con más poder se reconocen por todos sus nombres', () => {
  const pasa = (u, l) => L.deFiar(u, l) !== '',
    otra = 'https://a.test/lista.txt';
  for (const r of require('../../app/shield/resources.json'))
    if (/^trusted-/.test(r.name))
      for (const n of [r.name, ...(r.aliases || [])].map(x => x.replace(/\.js$/, '')))
        for (const c of ['', "'", '"']) assert.ok(!pasa(otra, `a.com##+js(${c}${n}${c}, x)`), n);
  assert.ok(pasa(otra, 'a.com##+js(noop)'));
  assert.ok(pasa(L.DE_SERIE.find(x => /uBlockOrigin/.test(x[1]))?.[1] || 'x', 'a.com##+js(noop)'));
});
