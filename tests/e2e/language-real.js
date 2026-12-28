// Traducir con el motor y los modelos de verdad, bajados de donde los baja Ruster. No va con las demás: baja unos 30 MB.
// Después de `npm run update:models`: node scripts/e2e.mjs light language-real
// Con Ruster en inglés, del español al inglés: ALL_LANGUAGES=1 LANGUAGE=en_GB
require('./harness')(async ({ R, ok, dor, hasta, foto, va }) => {
  const os = require('os'),
    path = require('path');
  await R((_, app) => {
    const pide = process.mainModule?.require || require;
    R.I = pide(app + '/language/translate.js');
    R.P = pide(app + '/language/pieces.js');
  }, path.resolve(process.env.APP));
  const di = (...x) => console.log('·', ...x, `(carga ${os.loadavg()[0].toFixed(1)})`),
    estado = () => R(() => [...R.V.ventanas][0].actual.traduce?.estado),
    empieza = () => R(() => void R.I.empieza([...R.V.ventanas][0], [...R.V.ventanas][0].actual)),
    memoria = () =>
      R(({ app }) => {
        const m = app.getAppMetrics().find(x => /^(Traductor de Ruster|Ruster translator)$/.test(x.name));
        return m ? Math.round(m.memory.workingSetSize / 1024) : 0;
      });
  const enIngles = await R(() => R.I.destino() === 'en');
  for (const [u, trozo] of enIngles
    ? [['https://es.wikipedia.org/wiki/Tranv%C3%ADa', /\btrams?\b/i]]
    : [
        ['https://en.wikipedia.org/wiki/Tram', /tranvía/],
        ['https://fr.wikipedia.org/wiki/Tramway', /tranvía/],
      ]) {
    const p = await va(u);
    ok('se ofrece', await hasta(async () => (await estado()) === 'ofrece', 20000));
    const t0 = Date.now();
    await empieza();
    ok(
      'baja',
      await hasta(async () => /va|si/.test(await estado()), 60000),
      await R(() => [...R.V.ventanas][0].actual.traduce),
    );
    di(u, 'bajar', Date.now() - t0, 'ms');
    // Lo que se ve, ya traducido.
    const visible = () =>
      p.evaluate(() =>
        [...document.querySelectorAll('#mw-content-text p')]
          .filter(e => {
            const r = e.getBoundingClientRect();
            return r.height && r.top < innerHeight && r.bottom > 0;
          })
          .map(e => e.textContent)
          .join('\n'),
      );
    const antes = await visible();
    await hasta(async () => trozo.test(await visible()), 30000);
    di('lo que se ve, desde pulsar', Date.now() - t0, 'ms');
    ok('traducido', trozo.test(await visible()), (await visible()).slice(0, 300));
    console.log('· antes', antes.slice(0, 200), '\n· ahora', (await visible()).slice(0, 900));
    await foto(new URL(u).host);
    di('memoria del motor', await memoria(), 'MB');
    await dor(3000);
    // Sin conexión y con el motor recién abierto.
    await R(({ session }) => {
      R.I.vuelve([...R.V.ventanas][0].actual);
      R.I.para();
      session.defaultSession.enableNetworkEmulation({ offline: true });
    });
    await dor(500);
    const t1 = Date.now();
    await empieza();
    ok('sin conexión también', await hasta(async () => trozo.test(await visible()), 60000));
    di('lo que se ve, ya bajado y sin conexión', Date.now() - t1, 'ms');
    await R(({ session }) => {
      session.defaultSession.disableNetworkEmulation();
      R.I.vuelve([...R.V.ventanas][0].actual);
    });
  }
});
