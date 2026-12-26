// Los iconos: en color al importar favoritos, y el de Ruster en el lanzador de Linux.
const http = require('http'),
  fs = require('fs');
require('./harness')(async ({ R, ok, dor, hasta, barra, foto, tam, va, U }) => {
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
  // Ninguna pestaña sin icono: el suyo, el guardado de su web o un dibujo.
  const visto = () =>
      barra.evaluate(() => {
        const f = document.querySelector('.p.si'),
          ve = e => e && getComputedStyle(e).display !== 'none';
        if (ve(f.querySelector('.g'))) return 'cargando';
        const dib = f.querySelector('.dib');
        return [ve(f.querySelector('img')) && 'favicon', ve(dib) && dib.dataset.de].filter(Boolean).join('+');
      }),
    es = async (n, x) => ok(n, await hasta(async () => (await visto()) === x), await visto());
  for (const k of ['inicio', 'historial', 'favoritos', 'descargas', 'claves', 'ajustes']) {
    await va(`ruster://${k}/`);
    await es('dibujo de ' + k, k);
  }
  await va(U + '/icono');
  await es('una web con favicon', 'favicon');
  await va('ruster://ajustes/');
  await es('de una web a Ajustes, el engranaje', 'ajustes');
  await va(U + '/icono');
  await es('y de vuelta, el favicon', 'favicon');
  await R(() => [...R.V.ventanas][0].recarga());
  await dor(300);
  await es('al recargar se conserva', 'favicon');
  await va(U + '/dos');
  await es('una web sin favicon, el globo', 'globo');
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    v.carga(v.actual, u);
  }, U + '/corta');
  await es('una página de error, el aviso', 'error');
  // Dormidas, como al recuperar la sesión: con el icono guardado de su web, o el globo.
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    v.nueva(u + '/icono', { delante: false, dormida: true, titulo: 'Dormida' });
    v.nueva('https://nunca.test/', { delante: false, dormida: true, titulo: 'Nunca vista' });
  }, U);
  const dormida = t =>
    barra.evaluate(t => {
      const f = [...document.querySelectorAll('.p')].find(f => f.title === t);
      return f && [f.querySelector('img').style.display !== 'none', f.querySelector('.dib')?.dataset.de];
    }, t);
  ok(
    'dormida, con el que tenía guardado',
    await hasta(async () => (await dormida('Dormida'))?.join() === 'true,'),
    await dormida('Dormida'),
  );
  ok('dormida y sin guardar, el globo', (await dormida('Nunca vista')).join() === 'false,globo');
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    for (let i = 0; i < 36; i++)
      v.nueva(i % 2 ? 'https://nunca.test/' + i : u + '/icono', { delante: false, dormida: true });
  }, U);
  await dor(400);
  ok(
    'con 40 pestañas, ninguna en blanco',
    await barra.evaluate(() =>
      [...document.querySelectorAll('.p:not(.si)')].every(f =>
        [...f.querySelectorAll('img, .dib, .g')].some(e => e.getBoundingClientRect().width === 16),
      ),
    ),
  );
  foto('muchas-pestanas');
  await R(() => {
    const v = [...R.V.ventanas][0];
    for (const p of [...v.pestanas]) if (p !== v.actual) v.quita(p);
  });
  await dor(300);
  // En una privada no se enseña el guardado en la normal.
  ok(
    'en una privada, el globo',
    await R(async (_, u) => {
      const v = R.V.privada('ruster://inicio/'),
        r = new Promise(s => {
          const m = v.w.webContents.send;
          v.w.webContents.send = function (k, d) {
            const p = k === 'estado' && d.pestanas.find(p => p.titulo === 'Dormida');
            if (p) s(!p.icono && p.dibujo === 'globo');
            return m.apply(this, arguments);
          };
        });
      v.nueva(u + '/icono', { delante: false, dormida: true, titulo: 'Dormida' });
      const bien = await r;
      await R.cierra(v);
      return bien;
    }, U),
  );
  // Todos juntos, para mirarlos.
  await R(() => {
    const v = [...R.V.ventanas][0];
    for (const k of ['inicio', 'historial', 'favoritos', 'descargas', 'claves', 'ajustes'])
      v.nueva(`ruster://${k}/`, { delante: false });
  });
  await dor(1200);
  foto('dibujos');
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
  s.closeAllConnections();
  s.close();
});
