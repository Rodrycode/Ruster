// Solo HTTPS: webs con cifrado, sin él, que dan vueltas, que tardan, con un certificado que no vale, y el aviso antes de entrar.
const fs = require('fs'),
  net = require('net'),
  http = require('http'),
  https = require('https'),
  { execFileSync } = require('child_process');
const D = process.env.DATA_DIR,
  pedidos = [],
  pagina = (r, t) => {
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    r.end(
      `<!doctype html><meta name=color-scheme content="light dark"><title>${t}</title><h1>${t}</h1>` +
        '<form method=post action=http://solo.test/envia><input name=a value=1><button id=envia>Enviar</button></form>',
    );
  },
  atiende = seguro => (q, r) => {
    const h = q.headers.host.split(':')[0];
    if (q.url === '/favicon.ico') return r.writeHead(404).end();
    pedidos.push(`${q.method} ${seguro ? 'https' : 'http'}://${h}${q.url}`);
    if (h === 'vueltas.test' && seguro) return r.writeHead(302, { location: `http://${h}${q.url}` }).end();
    if (h === 'guion.test' && seguro) {
      r.writeHead(200, { 'content-type': 'text/html' });
      return r.end(`<title>Guion</title><script>location.replace('http://guion.test/')</script>`);
    }
    pagina(r, `${h} ${seguro ? 'cifrada' : 'en claro'}`);
  };
execFileSync(
  'openssl',
  [
    ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=prueba.test'],
    ...['-keyout', D + '/clave', '-out', D + '/cert'],
  ],
  { stdio: 'ignore' },
);
const claro = http.createServer(atiende(false)),
  seguro = https.createServer(
    { key: fs.readFileSync(D + '/clave'), cert: fs.readFileSync(D + '/cert') },
    atiende(true),
  ),
  // Acepta la conexión y no dice nada.
  mudo = net.createServer(s => s.on('error', () => {}));
const oye = s => new Promise(si => s.listen(0, '127.0.0.1', () => si(s.address().port)));
Promise.all([claro, seguro, mudo].map(oye)).then(([c, s, m]) => {
  process.env.RESOLVE = [
    ...['solo', 'incog', 'corta'].map(h => `MAP ${h}.test:443 127.0.0.1:${c}`),
    `MAP lenta.test:443 127.0.0.1:${m}`,
    `MAP *.test:443 127.0.0.1:${s}`,
    `MAP *.test:80 127.0.0.1:${c}`,
  ].join(', ');
  require('./harness')(async ({ a, R, ok, dor, hasta, barra, tam, foto, mira, pag, va, U }) => {
    await tam(1200, 860);
    await R(({ session }) => {
      const r = process.mainModule.require;
      R.Y = r(process.env.APP + '/network/https.js');
      R.Y.mandos.espera = 1500;
      R.Y.mandos.resuelve = async (_, h) => (h === 'casa.test' ? ['192.168.1.1'] : ['93.184.216.34']);
      R.fia = s => s.setCertificateVerifyProc((q, si) => si(/^mala/.test(q.hostname) ? -202 : 0));
      R.fia(session.defaultSession);
    });
    const ve = u =>
        R((_, u) => {
          const v = [...R.V.ventanas].at(-1);
          v.carga(v.actual, u);
        }, u),
      donde = () => R(() => [...R.V.ventanas].at(-1).wc.getURL()),
      llega = u => hasta(async () => (await donde()) === u),
      titulo = () => R(() => [...R.V.ventanas].at(-1).wc.getTitle()),
      rotulo = () => barra.locator('#nocif').isVisible();

    await ve('http://doble.test/a?b=1#c');
    ok('un enlace http a una web con https se abre cifrado', await llega('https://doble.test/a?b=1#c'), await donde());
    ok('sin pedir nada en claro', !pedidos.some(x => x.includes('http://doble')), pedidos);
    ok('y la barra no avisa', !(await rotulo()));

    await ve('http://solo.test/b');
    ok('si no puede, se abre sin cifrar', await llega('http://solo.test/b'), await donde());
    ok('y la barra lo dice', await hasta(rotulo));
    await dor(300);
    foto('no-cifrada');
    await mira('barra', barra);
    ok('se recuerda', await R(() => !!R.D.datos().sinHttps['solo.test']));
    await R(() => [...R.V.ventanas][0].atras());
    ok('atrás vuelve a la de antes', await llega('https://doble.test/a?b=1#c'), await donde());

    await R(() => {
      const v = [...R.V.ventanas][0];
      v.ir('corta.test/x');
    });
    ok('escrita sin https, igual', await llega('http://corta.test/x'), await donde());

    pedidos.length = 0;
    await ve('http://vueltas.test/');
    ok('la que devuelve a http no da vueltas', await llega('http://vueltas.test/'), await donde());
    ok('una vez por cada lado', pedidos.join() === 'GET https://vueltas.test/,GET http://vueltas.test/', pedidos);
    pedidos.length = 0;
    await ve('http://guion.test/');
    ok(
      'tampoco si lo hace la página',
      await hasta(async () => (await titulo()) === 'guion.test en claro', 9000),
      pedidos,
    );

    const t0 = Date.now();
    await ve('http://lenta.test/');
    ok('si tarda demasiado, sin cifrar', await llega('http://lenta.test/'), await donde());
    ok('en su tiempo', Date.now() - t0 < 6000, Date.now() - t0);
    ok('pero eso no se recuerda', await R(() => !R.D.datos().sinHttps['lenta.test']));

    pedidos.length = 0;
    await ve('http://mala.test/');
    let e = await pag('ruster://error/');
    ok('con un certificado que no vale, el aviso de siempre', !!e && /no es segura/.test(await e.innerText('h1')));
    ok('y nada en claro', !pedidos.some(x => x.includes('http://mala')), pedidos);

    await ve('http://casa.test/');
    ok('lo que está en la red de casa, como antes', await llega('http://casa.test/'), await donde());
    await va(U + '/dos');
    ok('localhost, como antes', (await donde()) === U + '/dos');
    ok('y sin rótulo', await hasta(async () => !(await rotulo())));

    await ve('https://doble.test/');
    await llega('https://doble.test/');
    pedidos.length = 0;
    await (await pag('https://doble.test/')).click('#envia');
    ok('un formulario no se cambia', await hasta(() => pedidos.includes('POST http://solo.test/envia')), pedidos);

    // Con el aviso puesto.
    await R(() => (R.D.datos().avisaSinCifrar = true));
    await ve('http://solo.test/c');
    e = await hasta(async () => {
      const x = await pag('ruster://error/');
      return /no va cifrada/.test(await x.innerText('h1')) && x;
    });
    ok('avisa antes de abrir', !!e && !/Tor/.test(await e.innerText('main')), e && (await e.innerText('main')));
    ok('sin haber pedido nada en claro', !pedidos.some(x => x.includes('/c')), pedidos);
    await mira('aviso', e);
    foto('aviso');
    await e.click('#s');
    ok('y deja entrar', await llega('http://solo.test/c'), await donde());
    await ve('http://solo.test/d');
    ok('sin volver a preguntar', await llega('http://solo.test/d'), await donde());
    await ve('http://corta.test:' + c + '/');
    ok('otro puerto también se pregunta', await hasta(async () => (await donde()).startsWith('ruster://error/')));
    await va(U + '/dos');
    ok('localhost, sin preguntar', (await donde()) === U + '/dos');
    await R(() => R.Y.olvida());
    await ve('https://doble.test/');
    await llega('https://doble.test/');
    pedidos.length = 0;
    await (await pag('https://doble.test/')).click('#envia');
    e = await hasta(async () => {
      const x = await pag(/^ruster:\/\/error\/.*envio=1/);
      return x && /no se ha mandado/.test(await x.innerText('main')) && x;
    });
    ok('un formulario en claro también se para', !!e && !pedidos.length, pedidos);
    await e.click('#s');
    ok('y al aceptar se vuelve a él', await llega('https://doble.test/'), await donde());
    await (await pag('https://doble.test/')).click('#envia');
    ok('para enviarlo', await hasta(() => pedidos.includes('POST http://solo.test/envia')), pedidos);
    await R(() => (R.D.datos().avisaSinCifrar = false));

    // De incógnito.
    await R(() => {
      const v = R.V.privada('about:blank');
      R.fia(v.ses);
    });
    await dor(700);
    await ve('http://doble.test/p');
    ok('de incógnito, también cifrada', await llega('https://doble.test/p'), await donde());
    await ve('http://incog.test/p');
    ok('y si no puede, en claro', await llega('http://incog.test/p'), await donde());
    ok('sin dejar rastro', await R(() => !JSON.stringify(R.D.datos()).includes('incog.test')));

    const aj = await va('ruster://ajustes/#seguridad').catch(() => null);
    await R(() => {
      const v = [...R.V.ventanas][0];
      v.w.focus();
      v.carga(v.actual, 'ruster://ajustes/#seguridad');
    });
    const s = aj || (await pag('ruster://ajustes/'));
    const casilla = s.getByLabel('Avisar antes de abrir una web sin cifrar');
    ok('está en Ajustes', await hasta(() => casilla.isVisible()));
    await casilla.scrollIntoViewIfNeeded();
    await dor(300);
    foto('ajustes');
    await casilla.click();
    ok('y se guarda', await hasta(() => R(() => R.D.datos().avisaSinCifrar === true)));
    for (const x of [claro, seguro, mudo]) x.close();
  });
});
