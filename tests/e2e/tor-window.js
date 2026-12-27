// Lo propio de una ventana con Tor: el título, las páginas cifradas, el circuito y la identidad. Tor se sustituye por la red local.
require('./harness')(async ({ a, R, ok, dor, hasta, foto, U }) => {
  await R(() => {
    const r = process.mainModule.require,
      T = (R.T = r(process.env.APP + '/network/tor.js')),
      P = r(process.env.APP + '/network/proxy.js');
    T.listo = async () => {};
    P.aplicaTor = async () => {};
    R.vueltas = 0;
    T.reinicia = async () => void R.vueltas++;
  });
  const X = U.replace('localhost', 'sincifrar.test'),
    con = () => R(() => [...R.V.ventanas].filter(v => v.tor).map(v => v.privada)),
    pagina = u => hasta(() => a.windows().findLast(p => !p.isClosed() && p.url().startsWith(u)));
  ok(
    'qué se pide cifrado',
    (await R(() =>
      ['http://a.es/x', 'https://a.es/', 'http://a.onion/', 'ws://a.es/', 'ruster://inicio/']
        .map(R.T.cifrada)
        .join('|'),
    )) === 'https://a.es/x|||wss://a.es/|',
  );
  await R((_, u) => void R.V.conTor(u), X + '/dos');
  const e = await pagina('ruster://error/');
  ok('sin https, avisa', !!e && /no va cifrada/.test(await e.innerText('h1')), e && (await e.innerText('main')));
  foto('sin-cifrar');
  ok('el título no dice la web', (await R(() => [...R.V.ventanas].at(-1).w.getTitle())) === 'Ruster (Tor)');
  await e.click('#s');
  const p = await pagina(X + '/dos');
  ok('y deja entrar si se quiere', !!p && /Página dos/.test(await p.innerText('h1')));
  await dor(400);
  ok('con la web abierta, tampoco', (await R(() => [...R.V.ventanas].at(-1).w.getTitle())) === 'Ruster (Tor)');
  ok(
    'en una normal no cambia nada',
    await R(async (_, u) => {
      const v = [...R.V.ventanas][0];
      v.carga(v.actual, u);
      await new Promise(s => setTimeout(s, 900));
      return v.wc.getURL() === u && /^Dos/.test(v.w.getTitle());
    }, X + '/dos'),
  );
  const menu = () =>
    R(() => {
      const v = [...R.V.ventanas].at(-1);
      v.menuCerrado = 0;
      v.menuPrincipal();
      const l = v.menu.map(x => x.texto).filter(t => /circuito|identidad/.test(t || ''));
      v.cierraPanel();
      return l.length;
    });
  ok('están en el menú', (await menu()) === 2);
  await p.evaluate(() => (window.marca = 1));
  await R(() => R.V.nuevoCircuito([...R.V.ventanas].at(-1)));
  ok(
    'nuevo circuito: Tor vuelve a arrancar y se pide otra vez',
    (await hasta(async () => (await (await pagina(X)).evaluate(() => !window.marca)) === true)) &&
      (await R(() => R.vueltas)) === 1,
  );
  await R(() => void R.V.conTor());
  await dor(700);
  const antes = await con();
  await R(() => R.V.nuevaIdentidad().then(() => 0));
  await hasta(async () => (await con()).length === 1);
  await dor(500);
  const queda = await con();
  ok('nueva identidad: se cierran todas y queda una nueva', queda.length === 1 && !antes.includes(queda[0]), [
    antes,
    queda,
  ]);
  ok(
    'por otro camino y sin recordar nada',
    await R(() => R.vueltas === 2 && !R.T.sinCifrar.size && !R.T.cambiadas.size),
  );
  ok('la normal sigue', await R(() => [...R.V.ventanas].some(v => !v.privada)));
});
