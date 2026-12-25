const { app, session, BrowserWindow } = require('electron'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const dor = ms => new Promise(r => setTimeout(r, ms)),
  D = process.env.DATOS;
if (process.env.CON === 'ruster') require('./arranca.js');
else {
  app.setPath('userData', D);
  app.on('window-all-closed', () => {});
}
app.whenReady().then(async () => {
  const s = http.createServer((q, r) => {
    r.writeHead(200, {
      'content-type': 'application/octet-stream',
      'content-disposition': 'attachment',
      'content-length': 5000,
    });
    r.end(Buffer.alloc(5000));
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://localhost:${s.address().port}/`;
  await dor(4000);
  if (process.env.CON === 'ruster') {
    const v = [...globalThis.R.V.ventanas][0];
    v.carga(v.actual, U + 'archivo.bin');
    await dor(5000);
    console.log('RUSTER', JSON.stringify(require('../app/main.js').bajadas.map(b => [b.estado, b.recibido, b.ruta])));
  }
  for (const [n, pon] of [
    ['ruta', true],
    ['sin ruta', false],
  ]) {
    const ses = session.fromPartition('x' + n),
      w = new BrowserWindow({ show: false, webPreferences: { session: ses } }),
      d = path.join(D, 'b-' + n.replace(' ', ''));
    fs.mkdirSync(d, { recursive: true });
    ses.setDownloadPath(d);
    const r = await Promise.race([
      dor(6000).then(() => 'nada'),
      new Promise(z => {
        ses.on('will-download', (_, i) => {
          if (pon) i.setSavePath(path.join(d, 'a.bin'));
          i.once('done', (_, s) => z([s, i.getReceivedBytes(), i.getSavePath()]));
        });
        w.webContents.downloadURL(U + 'b.bin');
      }),
    ]);
    console.log('SOLO', n, JSON.stringify(r), fs.readdirSync(d));
  }
  app.exit(0);
});
