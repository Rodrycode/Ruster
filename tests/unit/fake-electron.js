// Un Electron de mentira para probar módulos sueltos de app/ con Node, sin abrir ninguna ventana.
const Module = require('node:module'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');

const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'ruster-unidad-'));
process.on('exit', () => fs.rmSync(carpeta, { recursive: true, force: true }));
const falso = {
  app: { getPath: () => carpeta, getVersion: () => '0.6.0', on() {}, isPackaged: false, setProxy: async () => {} },
  ipcMain: { on() {}, handle() {} },
  safeStorage: {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: t => Buffer.from(t).reverse(),
    decryptString: b => Buffer.from(b).reverse().toString(),
  },
  session: { defaultSession: { setProxy: async () => {}, resolveProxy: async () => 'DIRECT' } },
  webContents: { getAllWebContents: () => [] },
};
const carga = Module._load;
Module._load = function (n, ...x) {
  return n === 'electron' ? falso : carga.call(this, n, ...x);
};
module.exports = { carpeta, app: n => require(path.join(__dirname, '../../app', n)) };
