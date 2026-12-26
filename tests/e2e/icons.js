// Los iconos: en color al importar favoritos, y el de Ruster en el lanzador de Linux.
const http = require('http'),
  fs = require('fs');
require('./harness')(async ({ R, ok, dor, hasta, barra, foto, tam, va }) => {
  // Favoritos importados: con el icono del archivo, con el de la web y sin ninguno.
  const PNG = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    ),
    pedidas = [];
  const s = http.createServer((q, r) => {
    pedidas.push(q.headers.host.split(':')[0] + q.url);
    if (
      q.headers.host.startsWith('sinicono') ||
      (q.url === '/favicon.ico' && !q.headers.host.startsWith('solofavicon'))
    ) {
      r.writeHead(404);
      return r.end();
    }
    if (/icono|favicon/.test(q.url)) {
      r.writeHead(200, { 'content-type': 'image/png' });
      return r.end(PNG);
    }
    r.writeHead(200, { 'content-type': 'text/html' });
    r.end(
      q.headers.host.startsWith('conenlace')
        ? '<link rel="apple-touch-icon" href="/mi-icono.png?a=1&amp;b=2"><title>x</title>'
        : '<title>x</title>',
    );
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const P = s.address().port;
  const f = process.env.DATA_DIR + '/fav.html';
  fs.writeFileSync(
    f,
    `<!DOCTYPE NETSCAPE-Bookmark-file-1><DL><DT><A HREF="http://delarchivo.test:${P}/a" ICON="data:image/png;base64,${PNG.toString('base64')}">Del archivo</A><DT><A HREF="http://conenlace.test:${P}/b">Con enlace</A><DT><A HREF="http://solofavicon.test:${P}/">Solo favicon</A><DT><A HREF="http://sinicono.test:${P}/">Sin icono</A></DL>`,
  );
  await tam(1200, 860);
  await R(({ dialog }, f) => {
    R.antes = dialog.showOpenDialog;
    dialog.showOpenDialog = async () => ({ filePaths: [f] });
  }, f);
  const p = await va('ruster://favoritos/');
  await dor(400);
  await p.click('button:has-text("Importar de otro navegador")');
  ok(
    'importados con su icono, sin entrar',
    await hasta(() => barra.evaluate(() => document.querySelectorAll('#favoritos a img').length === 3)),
    await barra.evaluate(() => document.getElementById('favoritos').innerHTML.slice(0, 900)),
  );
  await R(({ dialog }) => {
    dialog.showOpenDialog = R.antes;
  });
  ok('el del archivo no se pide a la web', !pedidas.some(x => x.startsWith('delarchivo')));
  ok(
    'sin icono, la letra va en color',
    await barra.evaluate(() => {
      const m = /(\d+), (\d+), (\d+)/
        .exec(getComputedStyle(document.querySelector('#favoritos .letra')).backgroundColor)
        .slice(1)
        .map(Number);
      return Math.max(...m) - Math.min(...m) > 60;
    }),
  );
  await p.reload();
  await dor(500);
  foto('favoritos');
  // El icono elegido se conserva en el lanzador al cambiar el identificador de la aplicación.
  if (process.platform === 'linux') {
    const f = process.env.XDG_DATA_HOME + '/icons/hicolor/scalable/apps/com.yuanxrodry.ruster.svg';
    await R(() => {
      R.D.datos().icono = '5';
      process.mainModule.require(process.env.APP + '/windows/appearance.js').aplica();
    });
    ok('el icono elegido llega al lanzador', fs.existsSync(f));
    await R(() => process.mainModule.require(process.env.APP + '/windows/appearance.js').pon('2'));
    ok('y el de serie lo quita', !fs.existsSync(f));
  }
  // Con Ruster cerrado manda lo que queda en disco. Se abre otro de verdad con una copia de los datos, como tras cerrar este.
  if (process.platform === 'linux') {
    const f = process.env.XDG_DATA_HOME + '/icons/hicolor/scalable/apps/com.yuanxrodry.ruster.svg',
      lee = () => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''),
      copia = process.env.DATA_DIR + '-otra-vez',
      reabre = async () => {
        await R(() => R.D.ya());
        fs.rmSync(copia, { recursive: true, force: true });
        fs.mkdirSync(copia, { recursive: true });
        for (const n of ['datos.json', 'icono-mio.png'])
          if (fs.existsSync(`${process.env.DATA_DIR}/${n}`))
            fs.copyFileSync(`${process.env.DATA_DIR}/${n}`, `${copia}/${n}`);
        const b = await require('playwright-core')._electron.launch({
          executablePath: process.env.ELECTRON,
          args: [
            '--ozone-platform=x11',
            process.env.LEGACY_ENGINE ? '--in-process-gpu' : '--disable-gpu',
            __dirname + '/launch.js',
          ],
          env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined, DATA_DIR: copia },
        });
        await b.firstWindow();
        await dor(800);
        b.process().kill();
        await new Promise(z =>
          (b.process().exitCode ?? b.process().signalCode) !== null ? z() : b.process().once('exit', z),
        );
        fs.rmSync(copia, { recursive: true, force: true });
      },
      A = (que, x) =>
        R((_, [q, x]) => process.mainModule.require(process.env.APP + '/windows/appearance.js')[q](x), [que, x]);
    await A('pon', '5');
    const cinco = lee();
    await reabre();
    ok('al cerrar y abrir sigue el elegido', cinco.includes('<svg') && lee() === cinco);
    fs.rmSync(f);
    await reabre();
    ok('si falta, vuelve al abrir', lee() === cinco);
    await A('usa', process.env.APP + '/icons/7.png');
    const mio = lee();
    fs.rmSync(f);
    await reabre();
    ok('una imagen propia también', mio.includes('data:image/png;base64,') && lee() === mio);
    await A('pon', '2');
    await reabre();
    ok('volver al de serie no deja nada', !lee());
  }
  // El icono para los accesos directos de Windows, hecho con el motor de verdad.
  const tamanos = await R(({ nativeImage }) => {
    const r = process.mainModule.require,
      b = r(process.env.APP + '/windows/shortcut-icon.js').ico(
        nativeImage.createFromPath(process.env.APP + '/icons/5.png'),
      );
    return Array.from({ length: b.readUInt16LE(4) }, (_, i) => {
      const o = 6 + 16 * i,
        en = b.readUInt32LE(o + 12),
        t = nativeImage.createFromBuffer(b.subarray(en, en + b.readUInt32LE(o + 8))).getSize();
      return t.width === (b[o] || 256) && t.height === t.width ? t.width : 'mal';
    });
  });
  ok('el .ico lleva todos los tamaños', tamanos.join() === '256,128,64,48,32,24,16', tamanos);
  s.closeAllConnections();
  s.close();
});
