// Lo que se pone en la página para las passkeys, frente a una página que cambia lo suyo.
const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm');
const GUION = fs.readFileSync(path.join(__dirname, '../../inject/passkeys.js'), 'utf8');
const pide = async trampa => {
  const pedidas = [],
    s = { AbortController, AbortSignal, setTimeout, clearTimeout, btoa, atob, DOMException };
  s.window = s;
  // Como el motor cuando la página no puede pedirla: dice que no en el acto.
  s.CredentialsContainer = class {
    async get() {
      throw new DOMException('no', 'SecurityError');
    }
    async create() {}
  };
  s.pide = async (...a) => (pedidas.push(a), true);
  s.fin = () => {};
  s.movil = s.aqui = async () => false;
  vm.createContext(s);
  vm.runInContext(GUION, s);
  vm.runInContext(trampa, s);
  const r = await vm.runInContext(
    'new Promise(s => { new CredentialsContainer().get({ publicKey: { challenge: new Uint8Array(3) } }).catch(e => s(e.name)); setTimeout(s, 700, "nada"); })',
    s,
  );
  return [r, pedidas.length];
};
test('lo que el motor niega no llega a Ruster', async () => {
  assert.deepEqual(await pide(''), ['SecurityError', 0]);
});
test('tampoco si la página cambia Reflect.apply', async () => {
  assert.deepEqual(await pide('Reflect.apply = () => new Promise(() => {})'), ['SecurityError', 0]);
});
