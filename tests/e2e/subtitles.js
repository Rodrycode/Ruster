// Subtítulos automáticos, con un reconocedor de mentira: se piden, se baja lo que falta, se oye esta pestaña y no el micrófono, y se quitan.
const crypto = require('crypto'),
  fs = require('fs'),
  http = require('http'),
  path = require('path');
/// Un tono, en .wav.
const tono = hz => {
  const n = 48000 * 2,
    b = Buffer.alloc(44 + n * 2);
  b.write('RIFF');
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(48000, 24);
  b.writeUInt32LE(96000, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin((2 * Math.PI * hz * i) / 48000) * 12000, 44 + i * 2);
  return b;
};
require('./harness')(async ({ a, R, ok, dor, hasta, va, foto: saca, tam }) => {
  const foto = async n => {
      await dor(400);
      saca(n);
    },
    mp4 = fs.readFileSync(path.join(__dirname, '../fixtures/short.mp4')),
    P = {
      '/v': `<html lang=es><title>Vídeo</title><style>body{margin:0;background:#357}</style><video id=v width=640 height=360 loop muted autoplay src=/v.mp4></video><audio id=a loop src=/t.wav></audio><button id=p onclick="a.play()">Suena</button><button id=f onclick="document.documentElement.requestFullscreen()">Entera</button>`,
      '/otra': '<title>Otra</title>nada',
      '/drm': `<title>Protegido</title><video id=v width=640 height=360 loop muted autoplay src=/v.mp4></video><script>
navigator.requestMediaKeySystemAccess('org.w3.clearkey',[{initDataTypes:['keyids'],videoCapabilities:[{contentType:'video/mp4;codecs="avc1.42E01E"'}]}]).then(x=>x.createMediaKeys()).then(k=>v.setMediaKeys(k)).then(()=>document.title='listo',e=>document.title=String(e))</script>`,
    },
    cosas = { '/v.mp4': ['video/mp4', mp4], '/t.wav': ['audio/wav', tono(400)] },
    piezas = {},
    pedidas = [];
  for (const k of ['oido', 'voz-es', 'voz-en']) {
    const b = Buffer.from(k.repeat(3e5));
    cosas['/' + k] = ['application/octet-stream', b];
    piezas[k] = [{ n: k, u: 'p:' + k, t: b.length, h: crypto.createHash('sha256').update(b).digest('hex') }];
  }
  const s = http
    .createServer((q, w) => {
      const x = cosas[q.url];
      if (!x) {
        w.writeHead(P[q.url] ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
        return w.end('<!doctype html>' + (P[q.url] || ''));
      }
      if (piezas[q.url.slice(1)]) pedidas.push(q.url.slice(1));
      const [, de, h] = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '') || [];
      const fin = h ? +h : x[1].length - 1;
      w.writeHead(de ? 206 : 200, {
        'content-type': x[0],
        'content-length': fin + 1 - (+de || 0),
        ...(de && { 'content-range': `bytes ${de}-${fin}/${x[1].length}` }),
      });
      w.end(x[1].subarray(+de || 0, fin + 1));
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const S = `http://localhost:${s.address().port}`;
  await R(
    (_, [app, piezas, base, motor]) => {
      const pide = process.mainModule?.require || require;
      R.U = pide(app + '/language/subtitles.js');
      R.P = pide(app + '/language/pieces.js');
      R.P.mandos.piezas = piezas;
      R.P.mandos.bases = { p: base };
      R.U.mandos.motor = motor;
      R.v0 = () => [...R.V.ventanas][0];
    },
    [path.resolve(process.env.APP), piezas, S + '/', path.join(__dirname, '../fixtures/fake-voice-engine.js')],
  );
  const estado = () => R(() => R.U.estado(R.v0().actual)),
    cambia = () => R(() => void R.U.cambia(R.v0())),
    vista = () => hasta(() => a.windows().find(p => !p.isClosed() && /subtitles\.html/.test(p.url()))),
    dice = async () => (await (await vista()).locator('#t').innerText()).trim();

  await va(S + '/otra');
  await dor(500);
  ok('sin nada que oír, no se ofrecen', (await estado()) === '');
  let p = await va(S + '/v');
  ok('con un vídeo, sí', await hasta(async () => (await estado()) === 'puede', 8000));
  await p.click('#p');
  await cambia();
  let w = await vista();
  ok('dice lo que se baja', await hasta(async () => /Se bajan \d+ MB/.test(await dice())), await dice());
  ok('y aún no ha bajado nada', !pedidas.length && !(await R(() => R.U.vivo())));
  await foto('pide');
  await w.getByRole('button', { name: 'Bajar y empezar' }).click();
  ok(
    'oye lo que suena en la pestaña',
    await hasta(async () => (await dice()).endsWith('Oigo un tono de 400'), 15000),
    await dice(),
  );
  ok('solo ha bajado ese idioma', pedidas.join() === 'oido,voz-es', pedidas);
  ok('y la pestaña sigue sonando', await R(() => R.v0().actual.vista.webContents.isCurrentlyAudible()));
  await foto('oye');
  ok(
    'la web no lo nota',
    await p.evaluate(() => !document.querySelector('[class*=sub]') && document.body.children.length === 4),
  );
  ok(
    'esa vista no puede usar el micrófono',
    await w.evaluate(() =>
      navigator.mediaDevices.getUserMedia({ audio: true }).then(
        () => false,
        () => true,
      ),
    ),
  );
  await p.click('#f');
  ok('a pantalla completa siguen', await hasta(() => R(() => R.v0().completa)));
  ok(
    'encima del vídeo',
    await hasta(async () => (await w.locator('#c').isVisible()) && (await dice()).includes('400')),
  );
  await foto('completa');
  await p.evaluate(() => document.exitFullscreen());
  await hasta(() => R(() => !R.v0().completa));
  // Otra pestaña delante: se esconden y vuelven.
  const visible = () =>
    R(() =>
      R.v0().w.contentView.children.some(x => x.webContents?.getURL().includes('subtitles.html') && x.getVisible()),
    );
  await R(() => {
    R.antes = R.v0().actual;
    R.v0().nueva();
  });
  ok('en otra pestaña no salen', await hasta(async () => !(await visible())));
  await R(() => R.v0().elige(R.antes));
  ok('y al volver, sí', await hasta(visible));
  // Con otra web al lado, encima de la suya y no de la otra.
  await R(() => R.v0().alLado(R.v0().nueva('about:blank', { delante: false })));
  const donde = () =>
    R(() => {
      const v = R.v0(),
        s = v.w.contentView.children.find(x => x.webContents?.getURL().includes('subtitles.html')),
        a = s.getBounds(),
        b = R.antes.vista.getBounds();
      return s.getVisible() && a.x >= b.x && a.x + a.width <= b.x + b.width && b.width < v.zona().width;
    });
  ok('con dos webs a la vez, sobre la suya', await hasta(donde));
  await R(() => R.v0().elige(R.v0().otraDe(R.antes)));
  ok('y siguen ahí al usar la otra', await hasta(donde));
  await R(() => {
    const v = R.v0(),
      o = v.otraDe(R.antes);
    v.elige(R.antes);
    v.separa(R.antes);
    v.cierra(o);
  });
  ok('y al quitarla, también', await hasta(visible));
  // Cambiar de idioma.
  await w.locator('#c').hover();
  await w.getByRole('combobox').selectOption('en');
  ok('otro idioma se pregunta antes de bajarlo', await hasta(async () => /Se bajan/.test(await dice())));
  ok('y el de antes se cierra', !(await R(() => R.U.vivo())));
  await w.getByRole('button', { name: 'Bajar y empezar' }).click();
  ok('y sigue', await hasta(async () => (await dice()).endsWith('400'), 15000));
  await w.locator('#c').hover();
  // Se cierra al pulsarlo, a veces antes de que el clic termine. Que se ha quitado se mira ahora.
  await w
    .getByRole('button', { name: 'Quitar los subtítulos' })
    .click()
    .catch(() => {});
  ok(
    'se quitan, y el motor se cierra',
    await hasta(async () => (await estado()) === 'puede' && !(await R(() => R.U.vivo()))),
  );

  await cambia();
  ok('ya bajado, empieza solo', await hasta(async () => (await dice()).endsWith('400'), 15000));
  // El reconocedor se cae.
  await R(({ app }) => process.kill(app.getAppMetrics().find(x => x.name === 'Subtítulos de Ruster').pid));
  ok('si se cae, se dice', await hasta(async () => (await dice()) === 'Los subtítulos se han parado'));
  await foto('mal');
  await tam(420, 460);
  await foto('estrecho');
  await tam(1200, 860);
  p = await va(S + '/otra');
  ok('al cambiar de página se quitan', await hasta(async () => !(await visible())));

  p = await va(S + '/drm');
  ok('la prueba tiene un vídeo protegido', await hasta(async () => (await p.title()) === 'listo'), await p.title());
  await hasta(() => R(() => [...(R.v0().actual.videos?.values() || [])].some(x => x.drm)), 8000);
  await cambia();
  ok('con protección se dice, y no se intenta', await hasta(async () => /protegido/.test(await dice())), await dice());
  ok('ni se abre el motor', !(await R(() => R.U.vivo())));
  await foto('protegido');
  await R(() => R.U.para());
  s.closeAllConnections();
  s.close();
});
