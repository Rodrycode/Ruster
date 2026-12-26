// Spotify y Netflix sin anuncios, con unas webs de mentira que mandan los datos como las de verdad.
require('./harness')(async ({ R, ok, dor, va }) => {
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
});
