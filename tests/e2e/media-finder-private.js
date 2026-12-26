// Descarga avanzada en incógnito: su carpeta, sin rastro; y con Tor, todo por Tor.
const fs = require('fs'),
  http = require('http'),
  path = require('path');
require('./harness')(async ({ R, ok, dor, hasta, a, barra, panel }) => {
  const s = http.createServer((q, w) => {
    if (q.url === '/short.mp4') {
      w.writeHead(200, { 'content-type': 'video/mp4' });
      return w.end(fs.readFileSync(__dirname + '/../fixtures/short.mp4'));
    }
    w.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    w.end('<!doctype html><title>Secretísimo zanzibar</title><video src=/short.mp4></video>');
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const S = `http://localhost:${s.address().port}`;
  const C = process.env.HOME + '/ocultas';
  fs.rmSync(C, { recursive: true, force: true });
  fs.mkdirSync(C);
  await R((_, C) => {
    R.D.datos().carpetaIncognito = C;
    R.D.guardar();
  }, C);
  await R((_, u) => {
    const v = R.V.privada(u);
    if (v && !v.actual) v.nueva(u);
  }, S + '/zanzibar');
  await dor(1800);
  const U = '[...R.V.ventanas].find(v => v.privada)',
    e = f => R(`(() => { const v = ${U}; return ${f} })()`);
  ok('está en incógnito', await e('!!v && !v.tor && v.actual.url.includes("zanzibar")'));
  const paneles = () => a.windows().filter(p => /panel\.html/.test(p.url()));
  await e('(v.abre("bajar", { titulo: "x" }), 1)');
  await dor(400);
  let p;
  for (const x of paneles()) if (await x.locator('.ava').count()) p = x;
  await p.locator('.ava').click();
  await hasta(() => p.locator('button:has-text("Buscar otra vez")').count(), 30000);
  ok('lo encuentra', (await p.locator('.fi').count()) === 1);
  await p.locator('.fi button:has-text("MP3")').click();
  await p.locator('.b button.si').click();
  await hasta(() => fs.readdirSync(C).some(f => f.endsWith('.mp3')), 15000);
  await dor(500);
  ok('va a la carpeta de incógnito', fs.readdirSync(C).join() === 'Secretísimo zanzibar.mp3', fs.readdirSync(C));
  await barra.evaluate(() => {
    ruster.di('descargas');
  });
  await dor(500);
  const fuera = await panel.locator('.des').innerText();
  ok('no aparece en las descargas de fuera', /Descargas/.test(fuera) && !fuera.includes('zanzibar'), fuera);
  await e('(v.w.close(), 1)');
  await dor(1500);
  const mal = [],
    anda = d => {
      for (const f of fs.readdirSync(d, { withFileTypes: true })) {
        const q = path.join(d, f.name);
        if (q === C || /herramientas$/.test(q)) continue;
        if (/zanzibar/i.test(f.name)) mal.push(q);
        if (f.isDirectory()) anda(q);
        else if (f.isFile() && fs.statSync(q).size < 5e7 && /zanzibar/i.test(fs.readFileSync(q, 'latin1'))) mal.push(q);
      }
    };
  anda(process.env.HOME);
  if (process.env.DATA_DIR) anda(process.env.DATA_DIR);
  ok('ni rastro en el disco', !mal.length, mal);
  ok(
    'ni restos en la carpeta temporal',
    !fs.readdirSync('/tmp').some(
      f =>
        /^ruster-/.test(f) &&
        (() => {
          try {
            return fs.readdirSync('/tmp/' + f).some(x => /zanzibar/i.test(x));
          } catch {}
        })(),
    ),
  );
  ok(
    'con Tor, por su salida y sin caché',
    await R(() => {
      const r = process.mainModule
        .require(process.env.APP + '/downloads/media-download.js')
        .entorno('socks5h://127.0.0.1:9')
        .join(' ');
      return r.includes('--no-cache-dir') && r.endsWith('--proxy socks5h://127.0.0.1:9');
    }),
  );
  s.closeAllConnections();
  s.close();
});
