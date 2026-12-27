// Webs que echan a quien dice ser Chrome, a quien dice ser Electron, a todos o a nadie: Ruster tiene que acertar solo y sin insistir.
const http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, foto }) => {
  // El detector de webs rotas abre a escondidas la misma dirección y saldría en la cuenta.
  await R(() => {
    process.mainModule.require(process.env.APP + '/shield/broken-site.js').mandos.quieta = 1e9;
  });
  const l = [],
    NO =
      '<h1>No se ha podido iniciar sesión</h1><p>Es posible que el navegador o la aplicación no sean seguros. Prueba con otro navegador.</p>';
  let cambia = false;
  // Qué contesta cada una, según la dirección, si le han dicho Electron y cómo se lo piden.
  const WEBS = {
    verdad: (u, e) => (e !== cambia ? [200, '<h1>Dentro</h1>'] : [403, 'Forbidden']),
    chrome: (u, e) => (e ? [403, 'Access denied'] : [200, '<h1>Tienda</h1>']),
    nadie: () => [403, 'Forbidden'],
    desafio: () => [403, 'Un momento', { 'cf-mitigated': 'challenge' }],
    datadome: () => [403, 'x', { 'x-datadome': 'protected' }],
    cookie: () => [403, 'x', { 'set-cookie': 'datadome=abc; Path=/' }],
    captcha: () => [403, '<h1>Verificación</h1><div id=mi-captcha>Resuelve el captcha</div>'],
    mitad: u => [u === '/alta' ? 403 : 200, '<h1>Hola</h1>'],
    caida: (u, e) => (e ? [500, 'Error'] : [403, 'Forbidden']),
    pasos: (u, e) => [
      200,
      u === '/no' || (!e && u === '/sigue') ? NO : '<h1>Entrar</h1><p>Escribe tu correo para seguir</p>',
    ],
    formu: (u, e, m) =>
      m === 'POST' ? [403, 'Forbidden'] : [200, '<form method=post action=/x><button id=b>Pagar</button></form>'],
    // Tarda en acabar de cargar: da tiempo a escribir antes de que se sepa que la web no admite el navegador.
    escrito: () => [200, NO + '<form><input id=correo></form><img src=/lenta>'],
    articulo: () => [200, '<article><h1>Seguridad</h1><p>Es posible que el navegador no sea seguro.</p></article>'],
  };
  const s = http.createServer((q, r) => {
    const n = q.headers.host.split('.')[0],
      e = /Electron/.test(q.headers['user-agent']),
      icono = q.url === '/favicon.ico',
      [c, t, h] = icono ? [404, ''] : WEBS[n](q.url, e, q.method);
    if (q.url === '/lenta') return setTimeout(() => r.writeHead(404).end(), 4000);
    if (!icono) l.push([n, q.method, e]);
    r.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...h });
    r.end(
      `<!doctype html><title>${n}</title><body>${t}<script>document.title = /Electron/.test(navigator.userAgent) ? 'E' : 'C'</script>`,
    );
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const P = s.address().port,
    U = (h, r = '/') => `http://${h}.localhost:${P}${r}`,
    quieta = () => R(() => [...R.V.ventanas].at(-1).actual?.cargando === false);
  /// Con qué nombre se ha pedido, en orden: «CE» es primero Chrome y luego Electron.
  const desde = d =>
      l
        .slice(d)
        .map(x => (x[2] ? 'E' : 'C'))
        .join(''),
    ve = async (h, r) => {
      const d = l.length;
      await R(
        (_, u) => {
          const v = [...R.V.ventanas].at(-1);
          v.carga(v.actual, u);
        },
        U(h, r),
      );
      await hasta(() => l.length > d);
      await dor(900); // Por si pide otra vez.
      await hasta(quieta);
      await dor(200);
      return desde(d);
    },
    sabe = h => R((_, h) => R.D.datos().sinceras.includes(h), `${h}.localhost:${P}`),
    titulo = () => R(() => [...R.V.ventanas].at(-1).wc.getTitle());
  {
    await R((_, u) => {
      const v = [...R.V.ventanas].at(-1);
      v.carga(v.actual, u);
    }, U('escrito'));
    const js = c => R((_, c) => [...R.V.ventanas].at(-1).wc.mainFrame.executeJavaScript(c), c);
    await hasta(() => js('!!document.getElementById("correo")'));
    await js('document.getElementById("correo").value = "prueba@formulario.com"');
    await dor(7000);
    const r = await js('document.getElementById("correo").value');
    ok('no recarga lo que ya se ha empezado a escribir', r === 'prueba@formulario.com', r);
  }
  let x = await ve('verdad');
  ok('403 a Chrome: dice Electron y entra', x === 'CE' && (await sabe('verdad')), x);
  ok('la página ve lo mismo que el servidor', (await titulo()) === 'E');
  foto('dentro');
  x = await ve('verdad');
  ok('la segunda vez entra a la primera', x === 'E', x);
  x = await ve('chrome');
  ok('a quien quiere Chrome no se le cambia', x === 'C' && !(await sabe('chrome')) && (await titulo()) === 'C', x);
  x = await ve('nadie');
  ok('si echa a todos, un solo intento', x === 'CE' && !(await sabe('nadie')), x);
  x = await ve('nadie');
  ok('y no insiste', x === 'C', x);
  x = await ve('caida');
  ok('un error del servidor no es entrar', x === 'CE' && !(await sabe('caida')), x);
  for (const h of ['desafio', 'datadome', 'cookie', 'captcha']) {
    x = await ve(h);
    ok('un captcha no es un rechazo: ' + h, x === 'C' && !(await sabe(h)), x);
  }
  x = await ve('articulo');
  ok('un artículo no es un rechazo', x === 'C' && !(await sabe('articulo')), x);
  await ve('mitad');
  x = await ve('mitad', '/alta');
  ok('a mitad de una visita no se cambia', x === 'C', x);
  x = await ve('pasos', '/no');
  ok('rechazo por escrito: cambia y avisa', x === 'CE', x);
  foto('aviso');
  x = await ve('pasos', '/sigue');
  ok('al volver a entrar, pasa', x === 'E' && (await sabe('pasos')), x);
  await ve('formu');
  const d = l.length;
  await R(() => [...R.V.ventanas].at(-1).wc.executeJavaScript('b.click()', true));
  await dor(1500);
  ok('un formulario no se envía dos veces', l.slice(d).filter(x => x[1] === 'POST').length === 1, l.slice(d));
  cambia = true;
  x = await ve('verdad');
  ok('si deja de valer, lo olvida y entra', x === 'EC' && !(await sabe('verdad')), x);
  cambia = false;
  // De incógnito: ni usa lo de fuera ni lo deja.
  const privada = async h => {
    const d = l.length;
    await R(
      (_, u) => {
        R.V.privada(u);
      },
      U(h, '/sigue'),
    );
    await hasta(() => l.length > d);
    await dor(1200);
    return desde(d);
  };
  const cierra = async () => {
    await R(() => R.cierra(...[...R.V.ventanas].slice(1)));
    await dor(300);
  };
  const guardado = () => R(() => JSON.stringify(R.D.datos().sinceras));
  await R((_, h) => R.D.datos().sinceras.push(h), `verdad.localhost:${P}`);
  const antes = await guardado();
  x = await privada('verdad');
  ok('de incógnito empieza de cero y entra', x === 'CE', x);
  x = await ve('verdad');
  ok('y se acuerda mientras siga abierta', x === 'E', x);
  ok('pero no apunta nada', (await guardado()) === antes, await guardado());
  await cierra();
  x = await privada('verdad');
  ok('al cerrarla se olvida', x === 'CE', x);
  await cierra();
  const g = await R((_, k) => {
    const L = process.mainModule.require(process.env.APP + '/network/learned-sites.js'),
      g = [
        L.sincera('https://accounts.google.com/x'),
        L.sincera('https://accounts.google.com.malo.test/'),
        L.sincera(k),
        L.sincera(k, { tor: true }),
        L.sincera('https://accounts.google.com/x', { tor: true }),
      ];
    L.olvida();
    return [...g, L.sincera(k)].join();
  }, U('pasos'));
  ok('Google de serie, Tor aparte y borrado', g === 'true,false,true,false,true,false', g);
  s.closeAllConnections();
  s.close();
});
