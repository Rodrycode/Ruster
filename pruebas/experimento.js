const { app, session } = require('electron'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const dor = ms => new Promise(r => setTimeout(r, ms)),
  D = process.env.DATOS;
require('./arranca.js');
app.setPath('downloads', D + process.env.BARRA + 'bajadas');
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
  session.defaultSession.on('will-download', (_, i) => {
    console.log('RES pide', JSON.stringify([i.getSavePath(), i.getState()]));
    i.on('updated', (_, e) => console.log('RES va', e, i.getReceivedBytes(), i.isPaused(), i.canResume()));
    i.once('done', (_, e) => console.log('RES fin', e, i.getReceivedBytes(), i.canResume()));
  });
  const v = [...globalThis.R.V.ventanas][0];
  v.carga(v.actual, U + 'archivo.bin');
  await dor(5000);
  console.log(
    'RES ruster',
    JSON.stringify(require('../app/main.js').bajadas.map(b => [b.estado, b.recibido, b.ruta])),
    fs.existsSync(D + '/bajadas'),
    fs.readdirSync(D).join(),
  );
  app.exit(0);
});
