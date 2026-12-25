// Descarga avanzada: qué encuentra en cada tipo de página, elegir uno a uno o en masa, y bajar de verdad.
const fs = require('fs'),
  http = require('http');
require('./base')(async ({ R, ok, dor, hasta, panel, tam, foto, mira, caja, va, TAMS }) => {
  const Q = f =>
    R(`(() => { const A = process.mainModule.require(process.env.APP + '/avanzada.js'); return (${f})(A) })()`);
  // 2. Una página con de todo.
  const M = __dirname + '/medios/',
    pag = {
      '/todo': `<title>Página con de todo</title><h1>De todo</h1><figure><video src=/corto.mp4 controls></video><figcaption>Vídeo suelto &lt;b&gt;raro&lt;/b&gt; con un título larguísimo que no cabe de ninguna manera en una sola fila del panel</figcaption></figure><section><h2>Tono de prueba</h2><audio src=/tono.mp3></audio></section><iframe data-src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ" title="YouTube perezoso"></iframe><lite-youtube videoid="dQw4w9WgXcQ" playlabel="YouTube ligero"></lite-youtube><iframe data-lazy-src="https://player.vimeo.com/video/22439234" title="Vimeo perezoso"></iframe><div data-setup='{"sources":[{"src":"/otro.mp4"}]}'></div><iframe src=/dentro></iframe><div id=som></div><script>som.attachShadow({mode:'open'}).innerHTML='<video src=/sombra.mp4 title="En la sombra"></video>';fetch('/master.m3u8').then(()=>fetch('/c360.m3u8'))</script><script type="application/ld+json">{"@graph":[{"@type":"VideoObject","name":"De los datos","contentUrl":"/ld.mp4"}]}</script><a href="https://www.youtube.com/watch?v=jNQXAC9IVRw">Me at the zoo</a><a href="https://www.youtube.com/@canal">canal</a><a href="/suelto.mp4">Archivo suelto</a><a href="/noticia">noticia</a>`,
      '/dentro': '<title>x</title><video src=/marco.mp4 title="Dentro de un marco"></video>',
      '/nada': '<title>Nada</title><h1>Sin vídeos</h1>',
      '/uno': '<title>Solo uno</title><video src=/corto.mp4></video>',
    };
  const s = http.createServer((q, w) => {
    const u = q.url.split('?')[0],
      f = /mp4$/.test(u) ? 'corto.mp4' : u.slice(1);
    if (pag[u]) {
      w.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return w.end('<!doctype html>' + pag[u]);
    }
    if (/^[\w.]+$/.test(f) && fs.existsSync(M + f)) {
      w.writeHead(200, {
        'content-type': /mp4$/.test(f)
          ? 'video/mp4'
          : /mp3$/.test(f)
            ? 'audio/mpeg'
            : /m3u8$/.test(f)
              ? 'application/vnd.apple.mpegurl'
              : 'video/mp2t',
        'access-control-allow-origin': '*',
      });
      return w.end(fs.readFileSync(M + f));
    }
    w.writeHead(404);
    w.end('no');
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const S = `http://localhost:${s.address().port}`;
  const abre = async () => {
      await R(() => {
        const v = [...R.V.ventanas][0];
        v.cierraPanel();
        v.abre('bajar', { titulo: v.actual.titulo });
      });
      await dor(250);
      await panel.locator('button:has-text("Descarga avanzada")').click();
    },
    fin = () => hasta(() => panel.locator('button:has-text("Buscar otra vez")').count(), 40000),
    filas = () =>
      panel
        .locator('.fi')
        .evaluateAll(l => l.map(e => e.querySelector('b').textContent + '|' + e.querySelector('small').textContent));
  const C = await R(() => R.V.Ventana.carpetaDescargas(null));
  if (!C.includes('/r-avanzada2')) throw Error('carpeta que no es de la prueba');
  fs.mkdirSync(C, { recursive: true });
  for (const f of fs.readdirSync(C)) if (/\.mp[34]$/.test(f)) fs.rmSync(C + '/' + f);
  const hay = () => fs.readdirSync(C).filter(f => /\.mp[34]$/.test(f));
  const marcadas = () => panel.locator('.fi input:checked').count();
  // 4. Un flujo, una página sin nada y otra con uno solo.
  await va(S + '/todo');
  await dor(1500);
  await abre();
  await fin();
  const im = await R(() => [...R.V.ventanas][0].busqueda.lista.findIndex(x => /master\.m3u8/.test(x.url)));
  await panel.evaluate(i => {
    ruster.di('baja-elegidos', {
      filas: [{ i, mp3: false }, { i, mp3: false }, { i: 999 }, { i: 'x' }, null],
      calidad: 1080,
    });
  }, im);
  await hasta(() => hay().length >= 1, 15000);
  ok('baja un flujo HLS, una sola vez', hay().length === 1, hay());
  await va(S + '/nada');
  await dor(400);
  await abre();
  await fin();
  ok(
    'sin vídeos no sale el botón',
    !(await R(() => {
      const v = [...R.V.ventanas][0];
      return R.V.Ventana.bajable(v.actual.url, false, v.actual);
    })),
  );
  ok('dice que no hay', /No se ha encontrado/.test(await panel.locator('.avz').innerText()));
  await mira('sin nada', panel);
  await foto('nada');
  await va(S + '/uno');
  await dor(400);
  await abre();
  await fin();
  ok(
    'con vídeo sale el botón en cualquier web',
    await R(() => {
      const v = [...R.V.ventanas][0];
      return R.V.Ventana.bajable(v.actual.url, false, v.actual);
    }),
  );
  ok(
    'si solo hay uno, ya viene marcado',
    (await panel.locator('.fi').count()) === 1 && (await marcadas()) === 1,
    await filas(),
  );
  await va(S + '/nada');
  await dor(300);
  ok('al cambiar de página no se queda la lista de la otra', !(await panel.locator('.fi').count()));
  await va(S + '/uno');
  await dor(400);
  await abre();
  await fin();
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.nueva();
  });
  await dor(500);
  ok(
    'al cambiar de pestaña se cierra',
    !(await panel.locator('.fi').count()) || !(await R(() => [...R.V.ventanas][0].panel.getVisible())),
  );
  s.closeAllConnections();
  s.close();
});
