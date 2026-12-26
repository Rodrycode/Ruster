// Un PDF de dos páginas: desde una web y desde el disco.
const fs = require('fs'),
  http = require('http');
require('./harness')(async ({ a, R, ok, dor, foto }) => {
  const P = process.env.DATA_DIR + '/ejemplo.pdf';
  const b = await R(async ({ BrowserWindow }) => {
    const w = new BrowserWindow({ show: false });
    await w.loadURL(
      'data:text/html;charset=utf-8,' +
        encodeURIComponent(
          '<h1>Factura de prueba</h1><p>Página uno, con acentos: ñ á é.</p><div style="page-break-after:always"></div><h1>Segunda página</h1>',
        ),
    );
    const x = (await w.webContents.printToPDF({})).toString('base64');
    w.destroy();
    return x;
  });
  fs.writeFileSync(P, Buffer.from(b, 'base64'));
  const h = http
    .createServer((q, r) => {
      r.writeHead(200, { 'content-type': 'application/pdf' });
      r.end(fs.readFileSync(P));
    })
    .listen(0, '127.0.0.1');
  await dor(200);
  for (const [n, u] of [
    ['web', 'http://localhost:' + h.address().port + '/ejemplo.pdf'],
    ['disco', 'file://' + P],
  ]) {
    await R((_, u) => {
      const v = [...R.V.ventanas][0];
      v.carga(v.actual, u);
    }, u);
    await dor(5000);
    foto('pdf-' + n);
    console.log(
      '·',
      n,
      JSON.stringify(
        await R(() => {
          const v = [...R.V.ventanas][0],
            w = v.wc;
          return {
            url: w.getURL(),
            titulo: w.getTitle(),
            marcos: w.mainFrame.framesInSubtree.map(f => f.url.slice(0, 70)),
            panel: v.abierto?.tipo,
          };
        }),
      ),
    );
  }
  h.closeAllConnections();
  h.close();
});
