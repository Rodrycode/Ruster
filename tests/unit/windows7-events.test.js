const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm'),
  { EventEmitter } = require('node:events');
/// Un trozo de compat.js, entre dos marcas: entero necesita el motor.
const trozo = () => {
  const t = fs.readFileSync(path.join(__dirname, '../../windows7/compat.js'), 'utf8'),
    a = t.indexOf('const conDireccion'),
    b = t.indexOf("define(wc, 'navigationHistory'");
  assert.ok(a > 0 && b > a);
  return t.slice(a, b) + '});';
};
test('Windows 7: los avisos de navegación llevan su dirección, como en los motores nuevos', () => {
  const app = new EventEmitter();
  vm.runInNewContext(trozo(), { app, setImmediate, NIVEL: [] });
  const wc = new EventEmitter();
  app.emit('web-contents-created', {}, wc);
  for (const n of ['will-navigate', 'will-redirect']) {
    let parada = 0;
    wc.on(n, e => e.url.startsWith('ruster://') && e.preventDefault());
    const e = () => ({ preventDefault: () => parada++ });
    wc.emit(n, e(), 'https://a.es/', false, true);
    assert.equal(parada, 0, n);
    wc.emit(n, e(), 'ruster://ajustes/', false, true);
    assert.equal(parada, 1, n);
  }
});
