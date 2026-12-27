const { test, beforeEach } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');
const E = require('electron'),
  EXE = process.execPath,
  DATOS = path.join(carpeta, 'datos'),
  MENU = 'Microsoft/Windows/Start Menu/Programs/Ruster.lnk',
  FIJADO = 'Microsoft/Internet Explorer/Quick Launch/User Pinned/TaskBar/Ruster.lnk',
  SUELTO = 'Microsoft/Internet Explorer/Quick Launch/User Pinned/ImplicitAppShortcuts/a1b2/Ruster.lnk',
  WHATSAPP = 'Microsoft/Windows/Start Menu/Programs/WhatsApp Web (Ruster).lnk';
// Los accesos directos de mentira son archivos con sus datos en JSON.
let escritos = [],
  falla = false;
const lee = f => JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')),
  crea = (f, x = {}) => {
    fs.mkdirSync(path.dirname(path.join(carpeta, f)), { recursive: true });
    fs.writeFileSync(path.join(carpeta, f), JSON.stringify({ target: EXE, args: '', icon: '', ...x }));
  },
  icos = () => fs.readdirSync(DATOS).filter(f => /\.ico/.test(f));
Object.assign(E.app, {
  isPackaged: true,
  getPath: n => ({ userData: DATOS, appData: carpeta, desktop: path.join(carpeta, 'Escritorio') })[n],
});
E.nativeImage = {
  createFromPath: f => ({
    isEmpty: () => !fs.readFileSync(f).length,
    resize: ({ width }) => ({ toPNG: () => Buffer.from(`${path.basename(f)} ${width}`) }),
  }),
};
E.dialog = {};
E.BrowserWindow = { getAllWindows: () => [] };
E.shell = {
  readShortcutLink: f => JSON.parse(fs.readFileSync(f, 'utf8')),
  writeShortcutLink: (f, que, x) => {
    if (falla) return false;
    assert.equal(que, 'update');
    assert.ok(fs.existsSync(f), 'no se crea ninguno');
    escritos.push(path.relative(carpeta, f));
    fs.writeFileSync(f, JSON.stringify({ ...JSON.parse(fs.readFileSync(f, 'utf8')), ...x }));
    return true;
  },
};
Object.defineProperty(process, 'platform', { value: 'win32' });
const A = app('windows/appearance.js'),
  D = app('storage/data.js');
beforeEach(() => {
  fs.rmSync(carpeta, { recursive: true, force: true });
  fs.mkdirSync(DATOS, { recursive: true });
  escritos = [];
  falla = false;
  E.app.isPackaged = true;
  D.datos().icono = '2';
});

test('el icono elegido llega a los accesos directos que hay, y no crea ninguno', () => {
  crea(MENU);
  crea(FIJADO, { args: '--incognito' });
  crea(SUELTO, { icon: EXE });
  A.pon('5');
  const [ico] = icos();
  for (const f of [MENU, FIJADO, SUELTO]) assert.equal(lee(f).icon, path.join(DATOS, ico), f);
  assert.equal(lee(FIJADO).args, '--incognito');
  assert.ok(!fs.existsSync(path.join(carpeta, 'Escritorio')));
  assert.equal(fs.readFileSync(path.join(DATOS, ico)).readUInt16LE(4), 7);
});
test('no toca el de WhatsApp, los de otros programas ni los que tienen icono puesto a mano', () => {
  crea(WHATSAPP, { args: '--app=whatsapp' });
  crea('Escritorio/Otro.lnk', { target: '/otro/programa.exe' });
  crea('Escritorio/Mio.lnk', { icon: '/fotos/gato.ico' });
  fs.writeFileSync(path.join(carpeta, 'Escritorio/roto.lnk'), 'x');
  A.pon('5');
  A.pon('2');
  assert.deepEqual(escritos, []);
});
test('otro icono cambia de archivo y quita el anterior; el de serie no deja nada', () => {
  crea(MENU);
  A.pon('5');
  const antes = icos();
  A.pon('7');
  assert.equal(icos().length, 1);
  assert.notDeepEqual(icos(), antes);
  A.pon('2');
  assert.deepEqual(icos(), []);
  assert.equal(lee(MENU).icon, EXE);
});
test('al arrancar repone lo que falta, y si está bien no escribe', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const abre = () => {
    escritos = [];
    A.aplica();
    t.mock.timers.tick(5000);
  };
  crea(MENU);
  crea('Escritorio/Ruster.lnk');
  A.pon('5');
  abre();
  assert.deepEqual(escritos, []);
  crea(MENU); // Como al instalar encima otra versión.
  fs.rmSync(path.join(DATOS, icos()[0]));
  abre();
  assert.deepEqual(escritos, [path.normalize(MENU)]);
  assert.equal(lee(MENU).icon, path.join(DATOS, icos()[0]));
});
test('vale con una imagen propia, y con otra después', () => {
  crea(MENU);
  const pon = x => {
    fs.writeFileSync(path.join(DATOS, 'icono-mio.png'), x);
    A.pon('mio');
    return lee(MENU).icon;
  };
  const una = pon('una');
  assert.ok(fs.readFileSync(una).includes('icono-mio.png 256'));
  assert.notEqual(pon('otra'), una);
  assert.equal(icos().length, 1);
});
test('si no se puede cambiar un acceso directo, conserva el icono que usa', () => {
  crea(MENU);
  A.pon('5');
  const usa = lee(MENU).icon;
  falla = true;
  A.pon('7');
  assert.ok(fs.existsSync(usa));
});
test('lo anclado con Ruster abierto se arregla al cerrar', () => {
  let cierra;
  E.app.on = (que, f) => que === 'will-quit' && (cierra = f);
  A.pon('5');
  A.aplica();
  crea(FIJADO, { icon: EXE });
  cierra();
  assert.equal(lee(FIJADO).icon, path.join(DATOS, icos()[0]));
});
test('en desarrollo no toca nada', () => {
  crea(MENU);
  E.app.isPackaged = false;
  A.pon('5');
  assert.deepEqual([escritos, icos()], [[], []]);
});
