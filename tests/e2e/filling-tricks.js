// Rellenar en webs que hacen trampas: mueven la lista, mueven el foco, esconden campos, van aisladas o con un certificado que no vale.
const http = require('http'),
  https = require('https'),
  fs = require('fs'),
  { execFileSync } = require('child_process'),
  D = process.env.DATA_DIR;
const FORMA =
  '<form action=/dentro><input id=u name=u autocomplete=username><input id=p name=p type=password><button id=b>Entrar</button></form>';
const PAG = {
  '/entra': FORMA,
  '/guion': `<button id=otro onclick="document.querySelector('#p').focus()">Seguir</button>${FORMA}`,
  '/teclas': `<input id=antes><script>addEventListener('keydown',e=>e.key==='Tab'&&document.querySelector('#p').focus(),true)</script><p><a href=#>uno</a>${FORMA}`,
  '/nada': FORMA.replace('id=p', 'id=p style="opacity:0"'),
  '/caja': `<div style="opacity:.2"><div style="opacity:.2">${FORMA}</div></div>`,
  '/aislada': FORMA,
  '/marco':
    '<iframe id=m sandbox="allow-scripts" allow="publickey-credentials-get *" src=/llave width=300 height=80></iframe>',
  '/llave':
    '<p>llave<script>Reflect.apply=()=>new Promise(()=>{});navigator.credentials.get({publicKey:{challenge:new Uint8Array(16),allowCredentials:[]}}).catch(()=>{})</script>',
  '/dentro': '<h1>Dentro</h1>',
};
execFileSync(
  'openssl',
  [
    ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=prueba.test'],
    ...['-keyout', D + '/clave', '-out', D + '/cert'],
  ],
  { stdio: 'ignore' },
);
const atiende = (q, r) => {
    const u = new URL(q.url, 'http://x').pathname;
    r.writeHead(200, {
      'content-type': 'text/html; charset=utf-8',
      ...(u === '/aislada' ? { 'content-security-policy': 'sandbox allow-scripts allow-forms' } : {}),
    });
    r.end(
      `<!doctype html><title>${u}</title><meta name=color-scheme content="light dark"><style>input{display:block;margin:12px 0;width:260px;height:30px}</style>` +
        (PAG[u] || 'nada'),
    );
  },
  claro = http.createServer(atiende),
  seguro = https.createServer({ key: fs.readFileSync(D + '/clave'), cert: fs.readFileSync(D + '/cert') }, atiende),
  oye = s => new Promise(si => s.listen(0, '127.0.0.1', () => si(s.address().port)));
require('./harness')(async ({ R, ok, dor, hasta, pag, tam, va, foto }) => {
  const c = await oye(claro),
    s = await oye(seguro),
    U = `http://tienda.test:${c}`,
    DOS = `http://dos.test:${c}`,
    MALA = `https://mala.test:${s}`,
    BUENA = `https://buena.test:${s}`;
  await tam(1200, 860);
  await R(
    ({ session }, [U, DOS, MALA, BUENA]) => {
      for (const o of [U, MALA, BUENA]) R.D.claves.guarda(o, 'ana', 'De-Ana-77');
      for (const u of ['ana', 'eva']) R.D.claves.guarda(DOS, u, 'De-' + u);
      session.defaultSession.setCertificateVerifyProc((q, si) => si(/^mala/.test(q.hostname) ? -202 : 0));
    },
    [U, DOS, MALA, BUENA],
  );
  const lista = () =>
      R(() => {
        const v = [...R.V.ventanas].at(-1);
        return v.abierto?.tipo === 'rellenar' ? v.abierto.datos : null;
      }),
    valores = w => w.evaluate(() => ['#u', '#p'].map(x => document.querySelector(x).value).join('|')),
    abre = async u => {
      const w = await va(u);
      await w.waitForSelector('#p', { state: 'attached' });
      await dor(300);
      return w;
    },
    elige = () =>
      R(() => {
        const wc = [...R.V.ventanas].at(-1).panel.webContents;
        return wc.executeJavaScript('document.querySelector(".una").click()');
      });

  // La lista cambia de sitio justo antes del clic.
  let w = await abre(DOS + '/entra');
  await w.click('#p');
  await hasta(lista);
  await dor(500);
  const mueve = () =>
    w.evaluate(() => {
      document.querySelector('form').style.marginLeft = '300px';
      dispatchEvent(new Event('scroll'));
    });
  const x = (await lista()).ancla.x;
  await mueve();
  await hasta(async () => (await lista()).ancla.x !== x);
  await elige();
  await dor(150);
  ok('si la página acaba de mover la lista, el clic no elige', (await valores(w)) === '|' && !!(await lista()));
  await dor(400);
  await elige();
  ok('al rato, sí', await hasta(async () => (await valores(w)) === 'eva|De-eva'), await valores(w));

  // Con una sola cuenta.
  w = await abre(U + '/entra');
  await w.click('#p');
  ok('al pulsar en el campo se rellena', await hasta(async () => (await valores(w)) === 'ana|De-Ana-77'));
  w = await abre(U + '/entra?2');
  await w.evaluate(() => document.body.insertAdjacentHTML('afterbegin', '<input id=antes>'));
  await w.click('#antes');
  await w.keyboard.press('Tab');
  ok('y al llegar con el tabulador', await hasta(async () => (await valores(w)) === 'ana|De-Ana-77'));
  w = await abre(U + '/guion');
  await w.click('#otro');
  ok('si el foco lo mueve la página, sale la lista', (await hasta(lista))?.lista.length === 1);
  await dor(300);
  ok('y la página no recibe nada', (await valores(w)) === '|', await valores(w));
  w = await abre(U + '/teclas');
  await w.click('#antes');
  await w.keyboard.press('Tab');
  await dor(600);
  ok('tampoco si lo mueve con el tabulador', (await valores(w)) === '|', await valores(w));
  w = await abre(U + '/nada');
  await w.click('#u');
  await hasta(async () => (await valores(w)) !== '|');
  await dor(200);
  ok('la contraseña no va a un campo que no se ve', (await valores(w)) === 'ana|', await valores(w));
  w = await abre(U + '/nada?2');
  await w.click('#p');
  await dor(500);
  ok('ni al pulsar en él', (await valores(w)) === '|' && !(await lista()), await valores(w));
  w = await abre(U + '/caja');
  await w.click('#p');
  await dor(500);
  ok('ni dentro de cajas casi transparentes', (await valores(w)) === '|' && !(await lista()), await valores(w));

  // Aislada: tiene la dirección de la web, pero no es ella.
  w = await abre(U + '/aislada');
  ok('la prueba está aislada', (await w.evaluate(() => origin)) === 'null');
  await w.click('#p');
  await dor(500);
  ok('en una página aislada, nada', (await valores(w)) === '|' && !(await lista()), await valores(w));
  await w.fill('#u', 'luis');
  await w.fill('#p', 'otra');
  await w.click('#b');
  await pag(U + '/dentro');
  await dor(400);
  const pedidos = () =>
    R(() =>
      [...R.V.ventanas]
        .at(-1)
        .actual.pedidos.map(x => x.tipo)
        .join(),
    );
  ok('ni se ofrece guardar', !(await pedidos()), await pedidos());
  await va(BUENA + '/marco');
  await dor(1500);
  const quien = await R(() => {
    const f = [...R.V.ventanas][0].wc.mainFrame,
      { quienPide } = process.mainModule.require(process.env.APP + '/windows/passkeys.js');
    return [f, ...f.frames].map(x => quienPide(x)?.origen || x.origin);
  });
  ok('un marco aislado no cuenta como su web', quien.length === 2 && quien[0] === BUENA && quien[1] === 'null', quien);
  ok('ni saca la pregunta de la passkey', !(await pedidos()), await pedidos());

  // Un certificado que no vale, aunque se haya querido entrar.
  w = await abre(BUENA + '/entra');
  await w.click('#p');
  ok('con cifrado del bueno se rellena', await hasta(async () => (await valores(w)) === 'ana|De-Ana-77'));
  ok(
    'y puede haber passkeys',
    await w.evaluate(() => PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()),
  );
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    v.carga(v.actual, u);
  }, MALA + '/entra');
  const e = await pag('ruster://error/');
  ok('avisa del certificado', !!e && /no es segura/.test(await e.innerText('h1')));
  await e.evaluate(u => ruster.di('confiar', u), MALA + '/entra');
  w = await pag(MALA + '/entra');
  await w.waitForSelector('#p');
  await dor(300);
  await w.click('#p');
  await dor(500);
  ok('con uno que no vale, nada', (await valores(w)) === '|' && !(await lista()), await valores(w));
  foto('certificado');
  const llave = await w.evaluate(async () => [
    await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(),
    await Promise.race([
      navigator.credentials
        .create({
          publicKey: {
            challenge: new Uint8Array(16),
            rp: { name: 'x' },
            user: { id: new Uint8Array(4), name: 'x', displayName: 'x' },
            pubKeyCredParams: [{ type: 'public-key', alg: -7 }],
          },
        })
        .catch(e => e.name),
      new Promise(s => setTimeout(s, 3000, 'espera')),
    ]),
  ]);
  ok('ni passkeys', llave[0] === false && llave[1] === 'NotAllowedError' && !(await pedidos()), llave);
  await w.fill('#u', 'luis');
  await w.fill('#p', 'otra');
  await w.click('#b');
  await pag(MALA + '/dentro');
  await dor(400);
  ok('ni se ofrece guardar la contraseña', !(await pedidos()), await pedidos());

  // En las privadas se elige siempre, aunque haya una sola.
  await R((_, u) => void R.V.privada(u), U + '/entra?3');
  w = await pag(U + '/entra?3');
  for (const clase of ['de incógnito', 'con Tor']) {
    await dor(700);
    if (clase === 'con Tor') {
      await R((_, u) => {
        const v = [...R.V.ventanas].at(-1);
        v.tor = true;
        v.actual.vista.webContents.loadURL(u);
      }, U + '/entra?4');
      w = await pag(U + '/entra?4');
      await dor(700);
    }
    await w.click('#p');
    ok(clase + ' sale la lista', (await hasta(lista))?.lista.length === 1);
    await dor(450);
    ok(clase + ' no se rellena sola', (await valores(w)) === '|', await valores(w));
    await elige();
    ok(clase + ' se puede elegir', await hasta(async () => (await valores(w)) === 'ana|De-Ana-77'));
  }
  for (const z of [claro, seguro]) {
    z.closeAllConnections();
    z.close();
  }
});
