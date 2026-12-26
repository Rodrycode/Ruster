// Descarga avanzada: qué encuentra en cada tipo de página, elegir uno a uno o en masa, y bajar de verdad.
const fs = require('fs'),
  http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, panel, tam, foto, mira, caja, va, TAMS }) => {
  const Q = f =>
    R(
      `(() => { const A = process.mainModule.require(process.env.APP + '/downloads/media-finder.js'); return (${f})(A) })()`,
    );
  // 1. Direcciones de reproductores incrustados.
  const T = {
    'https://www.youtube.com/embed/aqz-KE-bpKQ?rel=0': 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ': 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://youtu.be/aqz-KE-bpKQ?t=3': 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://m.youtube.com/watch?app=x&v=aqz-KE-bpKQ&list=1': 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://www.youtube.com/embed/videoseries?list=PL1': '',
    'https://player.vimeo.com/video/22439234?h=abc123&x=1': 'https://vimeo.com/22439234/abc123',
    'https://geo.dailymotion.com/player/x1.html?video=x5kesuj': 'https://www.dailymotion.com/video/x5kesuj',
    'https://www.dailymotion.com/embed/video/x5kesuj': 'https://www.dailymotion.com/video/x5kesuj',
    'https://www.facebook.com/plugins/video.php?height=3&href=https%3A%2F%2Fwww.facebook.com%2Fa%2Fvideos%2F1%2F':
      'https://www.facebook.com/a/videos/1/',
    'https://platform.twitter.com/embed/Tweet.html?dnt=1&id=123': 'https://x.com/i/status/123',
    'https://www.tiktok.com/embed/v2/7100': 'https://www.tiktok.com/@_/video/7100',
    'https://www.instagram.com/reel/Ab_1/embed/': 'https://www.instagram.com/reel/Ab_1/',
    'https://player.twitch.tv/?video=v12&parent=a': 'https://www.twitch.tv/videos/12',
    'https://w.soundcloud.com/player/?url=https%3A//soundcloud.com/a/b&x=1': 'https://soundcloud.com/a/b',
    'https://embed.ted.com/talks/uno': 'https://www.ted.com/talks/uno',
    'https://archive.org/embed/BigBuckBunny_124': 'https://archive.org/details/BigBuckBunny_124',
    'https://framatube.org/videos/embed/9c9de5e8-0a1e-484a-b099-e80766180a6d':
      'https://framatube.org/videos/embed/9c9de5e8-0a1e-484a-b099-e80766180a6d',
    'https://fast.wistia.com/embed/medias/abc123.jsonp': 'https://fast.wistia.net/embed/iframe/abc123',
    'https://players.brightcove.net/1/default_default/index.html?videoId=55':
      'https://players.brightcove.net/1/default_default/index.html?videoId=55',
    'https://www.google.com/maps/embed?pb=1': '',
    'https://w.soundcloud.com/player/?url=javascript%3Aalert(1)': '',
    'https://www.facebook.com/plugins/video.php?href=file%3A%2F%2F%2Fetc%2Fpasswd': '',
  };
  const r = await Q(`A => Object.keys(${JSON.stringify(T)}).map(u => [u, A.deMarco(u)])`),
    malas = r.filter(([u, x]) => x !== T[u]);
  ok('reconoce los reproductores', !malas.length, malas);
  // 2. Una página con de todo.
  const M = __dirname + '/../fixtures/',
    pag = {
      '/todo': `<title>Página con de todo</title><h1>De todo</h1><figure><video src=/short.mp4 controls></video><figcaption>Vídeo suelto &lt;b&gt;raro&lt;/b&gt; con un título larguísimo que no cabe de ninguna manera en una sola fila del panel</figcaption></figure><section><h2>Tono de prueba</h2><audio src=/tone.mp3></audio></section><iframe data-src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ" title="YouTube perezoso"></iframe><lite-youtube videoid="dQw4w9WgXcQ" playlabel="YouTube ligero"></lite-youtube><iframe data-lazy-src="https://player.vimeo.com/video/22439234" title="Vimeo perezoso"></iframe><div data-setup='{"sources":[{"src":"/otro.mp4"}]}'></div><iframe src=/dentro></iframe><div id=som></div><script>som.attachShadow({mode:'open'}).innerHTML='<video src=/sombra.mp4 title="En la sombra"></video>';fetch('/master.m3u8').then(()=>fetch('/c360.m3u8'))</script><script type="application/ld+json">{"@graph":[{"@type":"VideoObject","name":"De los datos","contentUrl":"/ld.mp4"}]}</script><a href="https://www.youtube.com/watch?v=jNQXAC9IVRw">Me at the zoo</a><a href="https://www.youtube.com/@canal">canal</a><a href="/suelto.mp4">Archivo suelto</a><a href="/noticia">noticia</a>`,
      '/dentro': '<title>x</title><video src=/marco.mp4 title="Dentro de un marco"></video>',
      '/nada': '<title>Nada</title><h1>Sin vídeos</h1>',
      '/uno': '<title>Solo uno</title><video src=/short.mp4></video>',
    };
  const s = http.createServer((q, w) => {
    const u = q.url.split('?')[0],
      f = /mp4$/.test(u) ? 'short.mp4' : u.slice(1);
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
  await va(S + '/todo');
  await dor(1500);
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.abre('bajar', { titulo: v.actual.titulo });
  });
  await dor(300);
  await mira('bajar', panel);
  await caja('bajar');
  await foto('bajar');
  await R(() => [...R.V.ventanas][0].cierraPanel());
  await abre();
  await dor(1800);
  await foto('buscando');
  ok('termina de buscar', await fin());
  const l = await filas();
  console.log('·', JSON.stringify(l));
  const URLS = await R(() => [...R.V.ventanas][0].busqueda.lista.map(x => x.url));
  for (const u of [
    S + '/short.mp4',
    S + '/tone.mp3',
    'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://vimeo.com/22439234',
    S + '/otro.mp4',
    S + '/marco.mp4',
    S + '/sombra.mp4',
    S + '/ld.mp4',
    S + '/master.m3u8',
    'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    S + '/suelto.mp4',
  ])
    ok('encuentra ' + u.replace(S, ''), URLS.includes(u));
  ok(
    'ni repetidos ni calidades sueltas',
    new Set(URLS).size === URLS.length && !URLS.includes(S + '/c360.m3u8') && !URLS.some(u => /canal|noticia/.test(u)),
    URLS,
  );
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await dor(200);
    await mira('avanzada ' + w, panel);
    await caja('avanzada ' + w);
    await foto('avanzada-' + w);
  }
  await tam(1200, 860);
  // 3. Marcar, formato por archivo y en masa.
  const marcadas = () => panel.locator('.fi input:checked').count(),
    n = l.length,
    bajar = panel.locator('.b button.si');
  ok('empieza sin marcar', (await marcadas()) === 0 && (await bajar.isDisabled()));
  await panel.locator('#todos').check();
  ok('marcar todos', (await marcadas()) === n && (await bajar.textContent()) === 'Bajar ' + n);
  await panel.locator('#todos').uncheck();
  ok('desmarcar todos', (await marcadas()) === 0);
  await panel.locator('.cab button:has-text("MP3")').click();
  ok('todos en MP3', (await panel.locator('.fi [aria-pressed=true]:has-text("MP3")').count()) === n);
  await panel.locator('.cab button:has-text("MP4")').click();
  ok('todos en MP4', (await panel.locator('.fi [aria-pressed=true]:has-text("MP4")').count()) === n);
  const fi = u => panel.locator('.fi').nth(0).locator('xpath=..').locator('.fi').filter({ hasText: u });
  await fi('Vídeo suelto').locator('input').check();
  await fi('Tono de prueba').locator('input').check();
  await fi('Tono de prueba').locator('button:has-text("MP3")').click();
  await fi('En la sombra').locator('input').check();
  await fi('En la sombra').locator('button:has-text("MP3")').click();
  await fi('Dentro de un marco').locator('label').click();
  ok('cuatro marcadas', (await marcadas()) === 4 && (await bajar.textContent()) === 'Bajar 4');
  await foto('elegidas');
  const C = await R(() => R.V.Ventana.carpetaDescargas(null));
  if (!C.includes('/r-media-finder-players')) throw Error('carpeta que no es de la prueba');
  fs.mkdirSync(C, { recursive: true });
  for (const f of fs.readdirSync(C)) if (/\.mp[34]$/.test(f)) fs.rmSync(C + '/' + f);
  await bajar.click();
  await dor(700);
  await foto('bajando');
  const hay = () => fs.readdirSync(C).filter(f => /\.mp[34]$/.test(f));
  await hasta(() => hay().length >= 4 && !fs.readdirSync(C).some(f => /part$/.test(f)), 25000);
  await dor(500);
  const h = hay();
  console.log('·', JSON.stringify(h));
  ok(
    'baja los cuatro, cada uno en su formato',
    h.length === 4 &&
      h.filter(f => f.endsWith('.mp3')).length === 2 &&
      h.some(f => /^En la sombra.*mp3$/.test(f)) &&
      h.some(f => /^Dentro de un marco.*mp4$/.test(f)) &&
      h.every(f => fs.statSync(C + '/' + f).size > 5000),
    h,
  );
  await foto('bajadas');
  s.closeAllConnections();
  s.close();
});
