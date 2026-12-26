// Iconos en color al importar, el escudo al ponerse al día, incógnito sin sugerencias ni de favoritos, modos de arranque y anuncios de Spotify y Netflix.
const http = require('http'),
  fs = require('fs');
require('./base')(async ({ a, R, ok, dor, hasta, barra, panel, foto, tam, va, U }) => {
  // 1. Favoritos importados: con el icono del archivo, con el de la web y sin ninguno.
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
  const f = process.env.DATOS + '/fav.html';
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
  // 2. El escudo: luz mientras se actualiza y destello al acabar; nada de texto.
  await R(() => {
    const E = process.mainModule.require(process.env.APP + '/shield/shield.js');
    R.aviso = E.avisoListas;
    const L = process.mainModule.require(process.env.APP + '/shield/lists.js');
    L.bajar = async () => {
      await new Promise(r => setTimeout(r, 2500));
      if (R.falla) throw Error('sin red');
      return { listas: [], cambia: false, estado: { mirado: Date.now(), cuantas: 33 } };
    };
    const fs = process.mainModule.require('fs');
    fs.copyFileSync(process.env.APP + '/shield/filters.dat', process.env.DATOS + '/escudo.motor');
    R.E = E;
    [...R.V.ventanas][0].w.focus();
    E.actualizar();
  });
  const cl = () => barra.evaluate(() => document.getElementById('escudo').className);
  ok('se ilumina', await hasta(async () => /va/.test(await cl()), 2000));
  await dor(700);
  foto('escudo-luz');
  ok('sin texto', !/Actualizando/.test(await barra.innerText('#nav')));
  let d = false;
  await barra.evaluate(() => {
    window.vistas = [];
    new MutationObserver(() => window.vistas.push(document.getElementById('escudo').className)).observe(
      document.getElementById('escudo'),
      { attributes: true, attributeFilter: ['class'] },
    );
  });
  await hasta(async () => (d = /destello/.test(await cl())), 5000);
  if (d) {
    await dor(250);
    foto('escudo-destello');
  }
  await dor(1500);
  const vi = await barra.evaluate(() => window.vistas);
  ok(
    'un destello al acabar',
    vi.some(x => /destello/.test(x)),
    vi,
  );
  ok('y se queda como siempre', !/va|destello/.test(await cl()));
  ok('sin texto al acabar', !/Al día/.test(await barra.innerText('#nav')));
  await R(() => {
    R.falla = true;
    R.E.actualizar().catch(() => {});
  });
  await dor(4200);
  ok(
    'si falla, no hay destello',
    !/va|destello/.test(await cl()) && /no se han podido/.test(await barra.getAttribute('#escudo', 'title')),
  );
  // 3. De incógnito y con Tor, ni lo buscado antes ni los favoritos.
  await R(() => {
    R.D.datos().favoritos.push({ url: 'https://zanzibar-favorita.test/', titulo: 'Zanzibar favorita' });
    R.D.visita('https://zanzibar-visitada.test/', 'Zanzibar visitada');
  });
  await barra.evaluate(() => ruster.di('escribe', { t: 'zanz', x: 100, w: 400, i: -1 }));
  await dor(300);
  ok('en la normal sí salen los dos', (await R(() => [...R.V.ventanas][0].abierto?.datos?.lista?.length)) === 2);
  await R(() => [...R.V.ventanas][0].cierraPanel());
  for (const [n, m] of [
    ['incógnito', 'privada'],
    ['Tor', 'conTor'],
  ]) {
    await R((_, m) => {
      R.V[m]();
    }, m);
    await dor(1300);
    const b = await hasta(() => a.windows().findLast(p => !p.isClosed() && /toolbar\.html.*privada/.test(p.url())));
    await b.click('#u');
    await b.locator('#u').pressSequentially('zanzibar f', { delay: 25 });
    await dor(500);
    ok(
      n + ': ninguna sugerencia',
      (await R(() => {
        const v = [...R.V.ventanas].at(-1);
        return !v.abierto && !v.panel.getVisible();
      })) && (await b.evaluate(() => lista.length)) === 0,
    );
    foto('sin-sugerencias-' + m);
    ok(
      n + ': busca donde toca al buscar lo seleccionado',
      await R((_, t) => R.D.busca('hola', t), m === 'conTor').then(u =>
        m === 'conTor' ? /\.onion\//.test(u) : /google/.test(u),
      ),
    );
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
    await dor(400);
  }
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
  // 4. Con Ruster ya abierto: --incognito, --tor, --privada, con y sin dirección.
  const segunda = l =>
      R(({ app }, l) => {
        app.emit('second-instance', {}, ['ruster', ...l], '/');
      }, l),
    ult = () =>
      R(() => {
        const l = [...R.V.ventanas],
          v = l.at(-1);
        return { n: l.length, tor: !!v.tor, privada: !!v.privada, l: v.pestanas.map(p => p.url) };
      });
  for (const [l, tor, priv, u] of [
    [['--incognito'], 0, 1, 'ruster://inicio/'],
    [['--privada'], 0, 1, 'ruster://inicio/'],
    [['--tor'], 1, 1, 'ruster://inicio/'],
    [[], 0, 0, 'ruster://inicio/'],
    [['--incognito', U + '/dos'], 0, 1, U + '/dos'],
  ]) {
    await segunda(l);
    await dor(900);
    const x = await ult();
    ok('ruster ' + l.join(' '), x.n === 2 && x.tor === !!tor && x.privada === !!priv && x.l.join() === u, x);
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
    await dor(300);
  }
  // 5. Spotify y Netflix, con unas de mentira que mandan los datos como las de verdad.
  const HTML = `<!doctype html><title>x</title><h1>Sonando</h1><div data-testid="ad-companion-card" id=vis>Compra esto</div><div data-uia="billboard" id=promo>Nueva serie en la casa</div>`;
  await R(({ session }, h) => {
    const { Response } = globalThis,
      d = {
        '/estado': {
          state_machine: {
            tracks: [
              { content_type: 'TRACK', metadata: { uri: 'spotify:track:1', duration: 9 } },
              { content_type: 'AD', metadata: { uri: 'spotify:ad:1', duration: 30000 } },
              { content_type: 'AD', metadata: { uri: 'spotify:ad:2', duration: 20000 } },
              { content_type: 'TRACK', metadata: { uri: 'spotify:track:2', duration: 9 } },
            ],
            states: [
              { state_id: 'a', track: 0, transitions: { advance: { state_index: 1 }, skip_next: { state_index: 1 } } },
              { state_id: 'b', track: 1, disallow_seeking: true, transitions: { advance: { state_index: 2 } } },
              { state_id: 'c', track: 2, transitions: { advance: { state_index: 3 } } },
              { state_id: 'd', track: 3, transitions: { advance: null } },
            ],
          },
        },
        '/manifiesto': {
          result: {
            duration: 5000,
            adverts: { adBreaks: [{ ads: [1, 2] }] },
            video_tracks: [1],
            promo: { title: 'Otra serie' },
          },
        },
      };
    // El motor de Windows 7 no deja hacerse cargo de https así, pero sí interceptarlo.
    if (+process.versions.electron.split('.')[0] < 25)
      return void session.defaultSession.protocol.interceptBufferProtocol('https', (q, da) => {
        const u = new URL(q.url),
          x = d[u.pathname];
        da({
          mimeType: x ? 'application/json' : 'text/html',
          charset: 'utf-8',
          data: process.mainModule.require('buffer').Buffer.from(x ? JSON.stringify(x) : h),
        });
      });
    session.defaultSession.protocol.handle('https', q => {
      const u = new URL(q.url);
      return new Response(d[u.pathname] ? JSON.stringify(d[u.pathname]) : h, {
        headers: { 'content-type': d[u.pathname] ? 'application/json' : 'text/html' },
      });
    });
  }, HTML);
  const sp = await va('https://open.spotify.com/');
  await dor(400);
  for (const [n, f] of [
    ['fetch', 'fetch("/estado").then(r => r.json())'],
    ['texto', 'fetch("/estado").then(r => r.text()).then(JSON.parse)'],
    [
      'aviso en vivo',
      'fetch("/estado").then(r => r.text()).then(t => JSON.parse(`{"payloads":[{"type":"replace_state",${t.slice(1, -1)}}]}`).payloads[0])',
    ],
  ]) {
    const m = (await sp.evaluate(f)).state_machine;
    ok(
      'Spotify, tras una canción va otra: ' + n,
      m.states[0].transitions.advance.state_index === 3 &&
        m.states[0].transitions.skip_next.state_index === 3 &&
        m.states[1].disallow_seeking === false &&
        m.states[1].initial_playback_position === 30000 &&
        m.states[3].state_id === 'd',
      m,
    );
  }
  ok(
    'Spotify, tampoco los que se ven',
    await sp.evaluate(() => getComputedStyle(document.getElementById('vis')).display === 'none'),
  );
  const au = await sp.evaluate(async () => {
    new AudioContext({ sampleRate: 8000 });
    const n = 8000 * 20,
      v = new DataView(new ArrayBuffer(44 + n));
    [
      [0, 'RIFF'],
      [8, 'WAVEfmt '],
      [36, 'data'],
    ].forEach(([i, s]) => [...s].forEach((c, j) => v.setUint8(i + j, c.charCodeAt(0))));
    v.setUint32(4, 36 + n, 1);
    v.setUint32(16, 16, 1);
    v.setUint16(20, 1, 1);
    v.setUint16(22, 1, 1);
    v.setUint32(24, 8000, 1);
    v.setUint32(28, 8000, 1);
    v.setUint16(32, 1, 1);
    v.setUint16(34, 8, 1);
    v.setUint32(40, n, 1);
    const e = (window.e = new Audio(URL.createObjectURL(new Blob([v], { type: 'audio/wav' }))));
    e.volume = 0.01;
    await e.play();
    await new Promise(r => setTimeout(r, 600));
    const antes = [e.muted, e.currentTime];
    document.title = 'Advertisement';
    await new Promise(r => setTimeout(r, 700));
    const durante = [e.muted, e.currentTime];
    document.title = 'Mi canción';
    await new Promise(r => setTimeout(r, 500));
    return [antes, durante, e.muted];
  });
  ok(
    'Spotify, si uno se cuela: callado y al final',
    !au[0][0] && au[0][1] < 3 && au[1][0] && au[1][1] > 19 && au[2] === false,
    au,
  );
  const nf = await va('https://www.netflix.com/');
  await dor(400);
  const m = await nf.evaluate('fetch("/manifiesto").then(r => r.text()).then(JSON.parse)');
  ok('Netflix, sin cortes', !m.result.adverts && m.result.duration === 5000 && m.result.video_tracks.length === 1, m);
  ok(
    'Netflix, las promociones de sus series se quedan',
    m.result.promo.title === 'Otra serie' &&
      (await nf.evaluate(
        () =>
          getComputedStyle(document.getElementById('promo')).display !== 'none' &&
          getComputedStyle(document.getElementById('vis')).display !== 'none',
      )),
  );
  await R(() => {
    R.D.datos().sinAnunciosMedios = false;
  });
  await nf.reload();
  await dor(400);
  ok(
    'apagado en Ajustes, no toca nada',
    (await nf.evaluate('fetch("/manifiesto").then(r => r.text()).then(JSON.parse)')).result.adverts,
  );
  s.closeAllConnections();
  s.close();
});
