const { test } = require('node:test'),
  assert = require('node:assert/strict');
const { app } = require('./fake-electron.js');
const D = app('storage/data.js'),
  S = app('windows/shared.js'),
  Z = app('windows/sleep.js');
S.Ventana = { bajando: p => p.baja };
class Ventana extends Z(Object) {
  aLaVista() {
    return [this.actual];
  }
}
const pagina = (mas, h = {}, wc = {}) => ({
  url: 'https://foro.ejemplo.com/hilo',
  pedidos: [],
  vista: {
    webContents: {
      isDestroyed: () => false,
      getURL: () => 'https://foro.ejemplo.com/hilo',
      isCurrentlyAudible: () => false,
      isDevToolsOpened: () => false,
      navigationHistory: { restore() {}, canGoBack: () => true, canGoForward: () => false, ...h },
      ...wc,
    },
  },
  ...mas,
});

test('se duerme si nada lo impide', () => {
  const v = new Ventana();
  assert.equal(v.desvelo(pagina(), false), '');
  assert.match(v.desvelo((v.actual = pagina()), true), /viendo/);
});
test('la que se está leyendo en voz alta, tampoco', () => {
  const v = new Ventana(),
    p = pagina();
  v.voz = { p };
  assert.match(v.desvelo(p, true), /leyendo/);
  assert.equal(v.desvelo(pagina(), true), '');
});
test('lo que está en uso, no, aunque lo pida el usuario', () => {
  const v = new Ventana();
  for (const [mas, por] of [
    [{ suena: true }, /sonando/],
    [{ capta: true }, /cámara/],
    [{ pedidos: [{}] }, /pregunta/],
    [{ baja: true }, /bajando/],
    [{ enviado: true }, /formulario/],
    [{ cargando: true }, /cargando/],
    [{ url: 'ruster://ajustes/' }, /no es una web/],
    [{ vista: null }, /cerrando/],
  ])
    assert.match(v.desvelo(pagina(mas), true), por);
  assert.match(v.desvelo(pagina({}, {}, { isDevToolsOpened: () => true }), true), /herramientas/);
});
test('solas, además: ni recién usadas ni las que avisan', () => {
  const v = new Ventana();
  for (const mas of [{ sono: Date.now() }, { deClaude: Date.now() }]) {
    assert.notEqual(v.desvelo(pagina(mas), false), '');
    assert.equal(v.desvelo(pagina(mas), true), '');
  }
  D.datos().permisos['https://foro.ejemplo.com|notifications'] = true;
  assert.match(v.desvelo(pagina(), false), /avisos/);
  D.datos().permisos = {};
});
test('sin forma de recuperar el historial (Windows 7), solo las que no lo tienen', () => {
  const v = new Ventana();
  assert.match(v.desvelo(pagina({}, { restore: undefined }), true), /historial/);
  assert.equal(v.desvelo(pagina({}, { restore: undefined, canGoBack: () => false }), true), '');
});
test('excluir una web vale para todas sus direcciones, y en una privada no se guarda', () => {
  const v = new Ventana(),
    priv = Object.assign(new Ventana(), { privada: 'privada-1' });
  v.ponDespierta('https://www.ejemplo.com/', true);
  assert.deepEqual(D.datos().despiertas, ['ejemplo.com']);
  assert.match(v.desvelo(pagina(), true), /elegido/);
  v.ponDespierta('https://foro.ejemplo.com/', false);
  assert.deepEqual(D.datos().despiertas, []);
  priv.ponDespierta('https://secreta.test/', true);
  assert.ok(priv.noDuerme('https://a.secreta.test/'));
  assert.ok(!v.noDuerme('https://secreta.test/'));
  assert.deepEqual(D.datos().despiertas, []);
});
