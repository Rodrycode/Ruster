'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  { app } = require('./fake-electron'),
  D = app('storage/data.js'),
  H = app('network/https.js');
const pide = (url, x = {}, id = Math.random()) =>
  H.decide({ url, id, method: 'GET', ...x }, { ses: x.ses || SES, privada: !!x.privada, p: x.p || {} });
const SES = {};
H.mandos.resuelve = async () => ['93.184.216.34'];

test('qué direcciones se cambian a https', () => {
  const si = {
    'http://ejemplo.com': 'https://ejemplo.com',
    'http://ejemplo.com/a?b=http://c.es#d': 'https://ejemplo.com/a?b=http://c.es#d',
    'HTTP://ejemplo.com/': 'https://ejemplo.com/',
  };
  for (const [a, b] of Object.entries(si)) assert.equal(H.cifrable(a), b, a);
  for (const u of [
    'https://ejemplo.com/',
    'http://ejemplo.com:8080/',
    'http://localhost/',
    'http://localhost:3000/',
    'http://algo.localhost/',
    'http://127.0.0.1/',
    'http://192.168.1.1/',
    'http://10.0.0.8/',
    'http://172.20.0.2/',
    'http://8.8.8.8/',
    'http://[::1]/',
    'http://[fe80::1]/',
    'http://impresora.local/',
    'http://nas.lan/',
    'http://router/',
    'ruster://inicio/',
    'file:///tmp/a.html',
  ])
    assert.equal(H.cifrable(u), '', u);
});
test('qué es de casa', () => {
  for (const h of [
    'router',
    'nas.local',
    '192.168.0.1',
    '172.16.0.1',
    '169.254.3.3',
    '[::1]',
    '[fd12:3::1]',
    '100.64.0.1',
  ])
    assert.ok(H.deCasa(h), h);
  for (const h of ['ejemplo.com', '172.32.0.1', '8.8.8.8', '[2001:db8::1]', 'local.com', '192.169.0.1'])
    assert.ok(!H.deCasa(h), h);
});
test('se pide cifrada, y solo una vez por petición', async () => {
  assert.deepEqual(await pide('http://a.test/x', {}, 1), { a: 'https://a.test/x' });
  assert.deepEqual(await pide('https://a.test/x', {}, 1), {});
  assert.deepEqual(await pide('http://a.test/x', {}, 1), {}, 'ha vuelto a http: se deja');
  assert.deepEqual(await pide('http://a.test/y'), {}, 'y ya se sabe que no puede');
  H.puede(SES, false, 'https://a.test/');
  assert.deepEqual(await pide('http://a.test/y'), { a: 'https://a.test/y' }, 'hasta que entra cifrada');
  assert.deepEqual(await pide('http://b.test/', { method: 'POST' }), {}, 'un formulario no se toca');
});
test('si es la página la que vuelve a http una y otra vez, se deja', async () => {
  const p = {};
  let n = 0;
  while ((await pide('http://vueltas.test/', { p })).a && n < 20) n++;
  assert.equal(n, 4);
});
test('un nombre que lleva a la red de casa no se cambia', async () => {
  H.mandos.resuelve = async (_, h) => (h === 'mirouter.test' ? ['192.168.1.1'] : ['93.184.216.34']);
  assert.deepEqual(await pide('http://mirouter.test/'), {});
  assert.deepEqual(await pide('http://otra.test/'), { a: 'https://otra.test/' });
});
test('con el aviso puesto se pregunta por todo lo de fuera', async () => {
  D.datos().avisaSinCifrar = true;
  try {
    assert.deepEqual(await pide('http://c.test/'), { a: 'https://c.test/' }, 'primero se prueba');
    H.apunta(SES, false, 'http://c.test/', true);
    assert.deepEqual(await pide('http://c.test/'), { para: true });
    assert.deepEqual(await pide('http://c.test:8080/'), { para: true });
    assert.deepEqual(await pide('http://8.8.8.8/'), { para: true });
    assert.deepEqual(await pide('http://c.test/', { method: 'POST' }), { para: true });
    assert.deepEqual(await pide('http://192.168.1.1/'), {});
    assert.deepEqual(await pide('http://localhost:3000/'), {});
    H.acepta(SES, 'http://c.test/');
    assert.deepEqual(await pide('http://c.test/otra'), {});
    assert.deepEqual(await pide('http://c.test:8080/'), { para: true }, 'otro puerto es otra web');
  } finally {
    D.datos().avisaSinCifrar = false;
  }
});
test('lo aprendido: con caducidad, y de incógnito no se guarda ni se usa', async () => {
  const ses = {},
    priv = {};
  H.apunta(ses, false, 'http://vieja.test/', true);
  H.apunta(ses, false, 'http://lenta.test/', false);
  H.apunta(priv, true, 'http://secreta.test/', true);
  assert.ok(D.datos().sinHttps['vieja.test']);
  assert.ok(!D.datos().sinHttps['lenta.test'], 'si solo ha tardado, no se recuerda');
  assert.ok(!JSON.stringify(D.datos()).includes('secreta'));
  assert.ok(!H.noPuede(priv, true, 'http://vieja.test/'), 'lo de las normales no se usa');
  assert.ok(H.noPuede(priv, true, 'http://secreta.test/'));
  H.olvidaSesion(priv);
  assert.ok(!H.noPuede(priv, true, 'http://secreta.test/'));
  assert.ok(H.noPuede({}, false, 'http://vieja.test/'));
  D.datos().sinHttps['vieja.test'] = Date.now() - 8 * 864e5;
  assert.ok(!H.noPuede({}, false, 'http://vieja.test/'), 'a la semana se vuelve a probar');
});
