// Borrar lo de una web sin tocar las demás, y lo elegido al cerrar Ruster.
const http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, va, panel, barra, pag, mira, foto, tam }) => {
  const s = http
    .createServer((q, w) => {
      w.writeHead(200, { 'content-type': 'text/html' });
      w.end(`<!doctype html><title>${q.headers.host}</title><h1>Hola</h1>`);
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const W = h => `http://${h}:${s.address().port}/`,
    Q = f =>
      R(`(async () => { const Q = process.mainModule.require(process.env.APP + '/storage/clear-data.js'); ${f} })()`),
    /// Si aún está cargando, se vuelve a pedir.
    lee = async (f, u) => {
      await dor(250);
      return hasta(async () => (await pag(u)).evaluate(f));
    },
    deja = async h => {
      await va(W(h));
      await lee(() => {
        document.cookie = 'c=1; max-age=9999';
        localStorage.x = 1;
        return true;
      }, W(h));
    },
    queda = async h => {
      await va(W(h));
      return lee(() => [document.cookie, localStorage.x || ''].join('|'), W(h));
    },
    TODO = 'c=1|1',
    NADA = '|';

  for (const h of ['uno.test', 'cuenta.uno.test', 'dos.test', 'localhost']) await deja(h);

  // Desde el escudo, en la propia web.
  let p = await va(W('uno.test'));
  await p.evaluate(() => (sessionStorage.s = 1));
  await barra.click('#escudo');
  await hasta(() => panel.locator('.borra button').isVisible());
  await panel.click('.borra button');
  ok('dice de qué web es antes de borrar', /uno\.test/.test(await panel.innerText('.borra p')));
  await dor(300);
  await mira('borrar una web', panel);
  foto('borrar-una-web');
  await panel.click('.borra button:has-text("Cancelar")');
  ok('cancelar no borra', (await p.evaluate(() => document.cookie)) === 'c=1');
  await panel.click('.borra button');
  await panel.click('.borra button.si');
  ok(
    'borra y recarga',
    await hasta(() => p.evaluate(() => !document.cookie && !localStorage.length && !sessionStorage.length)),
  );
  // La página se queda vacía antes de que se acabe con las demás direcciones: se espera al aviso.
  ok('avisa al terminar', await hasta(() => R(() => [...R.V.ventanas][0].abierto?.datos.texto === 'Datos borrados')));
  ok('también sus otras direcciones', (await queda('cuenta.uno.test')) === NADA);
  ok('las demás webs, no', (await queda('dos.test')) === TODO);

  // En Ajustes.
  await deja('uno.test');
  p = await va('ruster://ajustes/#privacidad');
  const fila = t => p.locator('.f').filter({ hasText: t });
  ok('salen las webs con cookies', (await hasta(() => fila('uno.test').count())) === 1);
  await p.fill('input[type=search]', 'dos');
  ok('se buscan', (await fila('dos.test').count()) === 1 && !(await fila('uno.test').count()));
  await p.fill('input[type=search]', 'sincookies.test');
  ok('una sin cookies también se puede borrar', (await fila('No tiene cookies').locator('button').count()) === 1);
  await p.fill('input[type=search]', 'dos');
  await fila('dos.test').locator('button').click();
  ok('borra la elegida', await hasta(async () => !(await fila('dos.test').count())));
  await p.fill('input[type=search]', 'localhost');
  await fila('localhost').locator('button').click();
  ok('y una sin dominio, como localhost', await hasta(async () => !(await fila('localhost').count())));
  ok('la otra sigue', (await queda('uno.test')) === TODO && (await queda('dos.test')) === NADA);

  // Lo que se borra al cerrar.
  p = await va('ruster://ajustes/#privacidad');
  const alSalir = t => p.locator(`input[aria-label="Al cerrar, borrar: ${t}"]`);
  await alSalir('Cookies y datos de las webs').check();
  const casilla = p.locator('input[aria-label="Web que se conserva"]');
  await casilla.fill('hola');
  await casilla.press('Enter');
  await dor(400);
  ok('una palabra no es una web', !(await R(() => R.D.datos().conservan.length)));
  await casilla.fill('https://www.uno.test/algo');
  await casilla.press('Enter');
  ok('se apunta su dominio', await hasta(() => R(() => R.D.datos().conservan.join() === 'uno.test')));
  for (const w of [1200, 560]) {
    await tam(w, 860);
    await mira('privacidad ' + w, p);
    foto('privacidad-' + w);
  }
  await tam(1200, 860);
  await deja('cuenta.uno.test');
  await deja('dos.test');
  /// Como al salir, sin salir: dice si ha parado la salida y si luego la ha pedido otra vez.
  const sale = () =>
    R(async ({ app }) => {
      const Q = process.mainModule.require(process.env.APP + '/storage/clear-data.js'),
        quit = app.quit;
      let parada = false;
      const fin = new Promise(z => {
        app.quit = () => z(true);
        setTimeout(z, 8000, false);
      });
      Q.sale({ preventDefault: () => (parada = true) });
      const otra = parada && (await fin);
      app.quit = quit;
      return [parada, otra];
    });
  await R(() => (R.D.datos().versiones = { poniendo: { version: '9.9.9', t: Date.now() } }));
  ok('al reiniciar para actualizar, no borra', !(await sale())[0]);
  await R(() => (R.D.datos().versiones = {}));
  ok('estaba apuntado que había algo que borrar', await R(() => R.D.datos().sinLimpiar));
  ok('al salir espera a borrar y luego sale', (await sale()).join() === 'true,true');
  ok('y ya no queda nada pendiente', await R(() => !R.D.datos().sinLimpiar));
  ok(
    'se conservan las elegidas, con sus direcciones',
    (await queda('uno.test')) === TODO && (await queda('cuenta.uno.test')) === TODO,
  );
  ok('las demás, no', (await queda('dos.test')) === NADA);

  // Si Ruster se cayó, se hace al abrir.
  await deja('dos.test');
  await R(() => {
    const d = R.D.datos();
    Object.assign(d, { alSalir: { historial: true, cookies: true, cache: false }, sinLimpiar: true });
  });
  ok('hay historial', await R(() => R.D.datos().historial.length > 0));
  await Q('await Q.abre()');
  ok('lo que quedó pendiente se borra al abrir', await R(() => !R.D.datos().historial.length));
  ok('y queda apuntado para la próxima', await R(() => R.D.datos().sinLimpiar));
  ok('sin pestañas de la última vez', await R(() => !R.D.datos().sesion.length));
  ok('las cookies también', (await queda('dos.test')) === NADA && (await queda('uno.test')) === TODO);

  // Una ventana privada: lo suyo, y solo lo suyo.
  await deja('dos.test');
  await va('ruster://ajustes/'); // Que la única con esa dirección sea la privada.
  await R((_, u) => R.V.privada(u), W('dos.test'));
  const priv = await pag(W('dos.test'));
  await priv.evaluate(() => (document.cookie = 'p=1'));
  await R(async (_, f) => {
    const Q = process.mainModule.require(process.env.APP + '/storage/clear-data.js'),
      v = [...R.V.ventanas].find(x => x.privada);
    await Q.borraWeb(f, v.ses);
  }, 'dos.test');
  ok('en una privada borra lo suyo', (await priv.evaluate(() => document.cookie)) === '');
  await R(() => R.cierra([...R.V.ventanas].find(x => x.privada)));
  ok('y no lo de la normal', (await queda('dos.test')) === TODO);
  s.closeAllConnections();
  s.close();
});
