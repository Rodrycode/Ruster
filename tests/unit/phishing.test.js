'use strict';
const test = require('node:test'),
  assert = require('node:assert');
const L = require('../../app/shield/lookalike.js');
const de = (h, ...x) => {
  const r = L.mira(h, ...x);
  return r && [r.nivel, r.por, r.nombre].join(' ');
};
test('las verdaderas no se tocan', () => {
  for (const h of [
    'bbva.es',
    'www.bbva.es',
    'login.microsoftonline.com',
    'google.co.uk',
    'google.ru',
    'aws.amazon.com',
    'sede.dgt.gob.es',
    'www.correos.es',
    'cloud.google',
    'accounts.google.com',
    'agenciatributaria.gob.es',
  ])
    assert.equal(L.mira(h), null, h);
});
test('ni las que se parecen y son honradas', () => {
  for (const h of [
    'telegra.ph',
    'finance.ua',
    'idealist.org',
    'cloud.com',
    'pineapple.com',
    'orangejuice.com',
    'elpais.com',
    'appleinsider.com',
    '192.168.1.1',
    'localhost',
    'mi-blog.github.io',
  ])
    assert.equal(L.mira(h), null, h);
});
test('letras de otro alfabeto: se corta sin esperar', () => {
  assert.equal(de(new URL('https://аpple.com').hostname), 'alto letras Apple');
  assert.equal(de(new URL('https://www.caixabаnk.es').hostname), 'alto letras CaixaBank');
});
test('la verdadera por delante', () => {
  assert.equal(de('bbva.es.entrar.top'), 'alto dentro BBVA');
  assert.equal(de('www.paypal.com.cgi-bin.ejemplo.net'), 'alto dentro PayPal');
});
test('cifras, erratas y marca con cebo: solo si piden datos', () => {
  assert.equal(de('go0gle.com'), 'medio letras Google');
  assert.equal(de('rnicrosoft.com'), 'medio letras Microsoft');
  assert.equal(de('instgram.com'), 'medio errata Instagram');
  assert.equal(de('correos-aduanas.top'), 'medio nombre Correos');
  assert.equal(de('coinbase-login.pages.dev'), 'medio nombre Coinbase');
});
test('las webs del usuario también se protegen', () => {
  const mias = L.suyas(['cajapueblo.es', 'www.cajapueblo.es', '192.168.1.1', 'bbva.es']);
  assert.equal(de('cajapueblo-acceso.com', mias), 'medio nombre cajapueblo.es');
  assert.equal(
    de('cajapueblo.es', mias, d => d === 'cajapueblo.es'),
    null,
  );
  assert.equal(de('cajapueblo-acceso.com'), null);
});
test('la marca con la que se presenta una página', () => {
  assert.equal(L.nombrada('Banca online | BBVA').real, 'bbva.es');
  assert.equal(L.nombrada('Agencia Tributaria: devolución').nombre, 'Agencia Tributaria');
  assert.equal(L.nombrada('Mi blog de bbvaseries'), null);
});
test('todas las marcas dicen a dónde ir', () => {
  for (const m of L.MARCAS) assert.ok(m.n && m.d.length && m.d.every(d => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)), m.n);
});
test('las listas: se juntan, se buscan y una rota no estropea nada', () => {
  const B = require('../../app/shield/phishing-lists.js'),
    fs = require('fs'),
    c = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'fraude-')),
    { error } = console;
  console.error = () => {};
  try {
    fs.writeFileSync(c + '/a.txt', '# hola\nmala.test\nOtra.test\n');
    fs.writeFileSync(c + '/b.txt', '{"primary":{"added":["nueva.test"]},"community":{"added":["dudosa.test"]}}');
    fs.writeFileSync(c + '/c.txt', '<html>\n<h1>502</h1>\n</html>');
    B.junta(
      c,
      ['a', 'b', 'c', 'no-existe'].map(n => ({ n, min: 1 })),
    );
    const l = B.abre(c),
      hay = t => B.esta(l, t);
    assert.deepEqual(['mala.test', 'otra.test', 'nueva.test'].map(hay), [true, true, true]);
    assert.deepEqual(['dudosa.test', 'buena.test', 'ala.test', ''].map(hay), [false, false, false, false]);
    assert.equal(B.abre(c + '/nada').length, 0);
    assert.throws(() => B.lee('una.test\n', 100));
    assert.equal(B.tocan(c).length, B.LISTAS.length);
  } finally {
    console.error = error;
    fs.rmSync(c, { recursive: true });
  }
});
test('baja solo lo que cambia, y si falla se queda lo que había', async () => {
  const B = require('../../app/shield/phishing-lists.js'),
    fs = require('fs'),
    c = fs.mkdtempSync(require('path').join(require('os').tmpdir(), 'fraude-')),
    n = B.LISTAS.find(l => l.n === 'novedades'),
    da = (status, t, etag = 'x') => ({ status, ok: status === 200, text: async () => t, headers: { get: () => etag } }),
    { error } = console;
  console.error = () => {};
  try {
    const bueno = '{"primary":{"added":["nueva.test"]}}';
    assert.equal(await B.baja(async () => da(200, bueno), c, [n]), true);
    assert.ok(B.esta(B.abre(c), 'nueva.test'));
    let con;
    assert.equal(await B.baja(async (_, o) => ((con = o.headers['If-None-Match']), da(304, '')), c, [n]), false);
    assert.equal(con, 'x');
    assert.equal(await B.baja(async () => da(200, '<html>'), c, [n]), false);
    assert.ok(B.esta(B.abre(c), 'nueva.test'));
    assert.ok(!B.tocan(c).includes(n));
  } finally {
    console.error = error;
    fs.rmSync(c, { recursive: true });
  }
});
