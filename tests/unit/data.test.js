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
