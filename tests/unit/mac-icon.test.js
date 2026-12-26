const { test, beforeEach, after } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  hijos = require('node:child_process');
const { app, carpeta } = require('./fake-electron.js');
const E = require('electron'),
  EXE = process.execPath,
  RUSTER = path.join(carpeta, 'Ruster.app'),
  ICONO = path.join(RUSTER, 'Icon\r');
let dock = 0,
  puestos = [];
// Hace lo que macOS: con imagen deja el archivo del icono y sin ella lo quita.
hijos.execFile = (orden, args, fin) => {
  assert.equal(orden, '/usr/bin/osascript');
  const [paquete, foto] = args.slice(-2);
  assert.equal(paquete, RUSTER);
  setImmediate(() => {
    puestos.push(foto && path.basename(foto));
    if (foto) fs.writeFileSync(ICONO, '');
    else fs.rmSync(ICONO, { force: true });
    fin(null);
  });
};
Object.assign(E.app, { isPackaged: true, dock: { setIcon: () => dock++ } });
E.nativeImage = { createFromPath: () => ({}) };
E.dialog = {};
E.shell = {};
E.BrowserWindow = { getAllWindows: () => [] };
Object.defineProperty(process, 'platform', { value: 'darwin' });
process.execPath = path.join(RUSTER, 'Contents/MacOS/Ruster');
after(() => (process.execPath = EXE));
const A = app('windows/appearance.js'),
  { ponPaquete } = app('windows/mac-icon.js'),
  D = app('storage/data.js'),
  acaba = () => new Promise(z => setTimeout(z, 50));
beforeEach(() => {
  fs.rmSync(RUSTER, { recursive: true, force: true });
  fs.mkdirSync(RUSTER, { recursive: true });
  E.app.isPackaged = true;
  D.datos().icono = '2';
  puestos = [];
  dock = 0;
});

test('el icono elegido se pone en Ruster.app, y queda el último', async () => {
  A.pon('5');
  A.pon('7');
  await acaba();
  assert.deepEqual(puestos, ['5.png', '7.png']);
  assert.equal(dock, 2);
});
test('el de serie lo quita, y si no había nada no toca Ruster.app', async () => {
  A.pon('2');
  await acaba();
  assert.deepEqual(puestos, []);
  A.pon('5');
  A.pon('2');
  await acaba();
  assert.deepEqual(puestos, ['5.png', '']);
  assert.ok(!fs.existsSync(ICONO));
});
test('al arrancar solo lo pone si falta, como tras actualizar', async () => {
  D.datos().icono = '5';
  A.aplica();
  await acaba();
  assert.deepEqual(puestos, ['5.png']);
  A.aplica();
  await acaba();
  assert.deepEqual(puestos, ['5.png']);
  assert.equal(dock, 2);
});
test('en desarrollo no toca nada', async () => {
  E.app.isPackaged = false;
  A.pon('5');
  await ponPaquete('');
  assert.deepEqual(puestos, []);
});
