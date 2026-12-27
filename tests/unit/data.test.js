const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');
const D = app('storage/data.js'),
  P = app('network/proxy.js'),
  T = app('downloads/torrent.js');

test('origen y huésped solo de webs', () => {
  assert.equal(D.origen('https://a.com/b?c'), 'https://a.com');
  for (const u of ['file:///etc/passwd', 'javascript:alert(1)', 'nada']) assert.equal(D.origen(u), '');
});
test('lo guardado vuelve, y solo lo lee su dueño', () => {
  D.datos().inicio = 'https://inicio.test/';
  D.ya();
  const f = path.join(carpeta, 'datos.json');
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).inicio, 'https://inicio.test/');
  if (process.platform !== 'win32') assert.equal(fs.statSync(f).mode & 0o777, 0o600);
});
test('las contraseñas no se escriben en claro', () => {
  D.claves.guarda('https://a.test', 'ana', 'secreto-de-ana');
  for (const f of fs.readdirSync(carpeta))
    assert.ok(!fs.readFileSync(path.join(carpeta, f)).includes('secreto-de-ana'), f);
});
test('proxy: se entiende lo que se pega y se rechaza lo que no vale', async () => {
  const pon = x => P.cambia({ modo: 'manual', tipo: 'http', ...x });
  assert.match((await pon({ host: '' })).mal, /Escribe el servidor/);
  await pon({ host: 'socks5://proxy.test:1080' });
  const { tipo, host, puerto } = D.datos().proxy;
  assert.deepEqual([tipo, host, +puerto], ['socks5', 'proxy.test', 1080]);
});
test('enlaces magnet', () => {
  const h = 'a'.repeat(40);
  assert.equal(T.esMagnet(`magnet:?xt=urn:btih:${h}&dn=x`), true);
  for (const u of ['magnet:?dn=x', `magnet:?xt=urn:btih:${h.slice(1)}`, `https://a.test/?xt=urn:btih:${h}`])
    assert.equal(T.esMagnet(u), false, u);
});
test('la sesión de antes, sin ventanas, pasa a ser una', () => {
  const [a, b] = ['https://a.test/', 'https://b.test/'].map(url => ({ url, titulo: url }));
  assert.deepEqual(D.ventanasDe([a, b]), [{ actual: 0, grupos: [], pestanas: [a, b] }]);
  const v = { ancho: 800, actual: 1, grupos: [{ id: 'g' }], pestanas: [a, { ...b, grupo: 'g' }] };
  assert.deepEqual(D.ventanasDe([v]), [v]);
  // Lo que no vale se quita, y la que se veía sigue siendo la misma.
  assert.equal(D.ventanasDe([{ ...v, pestanas: [{ url: 'file:///x' }, b], actual: 1 }])[0].actual, 0);
  for (const mal of [
    null,
    'x',
    {},
    [null],
    [{ pestanas: 'x' }],
    [{ pestanas: [] }],
    [{ pestanas: [null, { url: 1 }] }],
  ])
    assert.deepEqual(D.ventanasDe(mal), []);
});
test('lo que se guarda solo no pisa lo que se guarda después, y no deja restos', async () => {
  const fs = require('node:fs'),
    path = require('node:path'),
    f = path.join(D.carpeta(), 'datos.json'),
    de = fs.fsync;
  let sigue;
  fs.fsync = (h, f) => (sigue = () => de(h, f)); // Un disco lento.
  try {
    D.datos().inicio = 'https://primero.test/';
    D.guardar();
    await new Promise(n => setTimeout(n, 900));
    assert.ok(sigue);
    D.datos().inicio = 'https://segundo.test/';
    D.ya();
    sigue();
    await new Promise(n => setTimeout(n, 100));
  } finally {
    fs.fsync = de;
  }
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).inicio, 'https://segundo.test/');
  D.datos().inicio = 'https://tercero.test/';
  D.guardar();
  await new Promise(n => setTimeout(n, 1000));
  assert.equal(JSON.parse(fs.readFileSync(f, 'utf8')).inicio, 'https://tercero.test/');
  assert.deepEqual(
    fs.readdirSync(D.carpeta()).filter(n => n.endsWith('.tmp')),
    [],
  );
});
