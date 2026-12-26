// De incógnito y con Tor no se sugiere ni lo buscado antes ni lo guardado.
require('./harness')(async ({ a, R, ok, dor, hasta, barra, foto, tam }) => {
  await tam(1200, 860);
  await R(() => {
    R.C.anade([{ url: 'https://zanzibar-favorita.test/', titulo: 'Zanzibar favorita' }]);
    R.D.visita('https://zanzibar-visitada.test/', 'Zanzibar visitada');
  });
  await barra.evaluate(() => ruster.di('escribe', { t: 'zanz', x: 100, w: 400, i: -1 }));
  await dor(300);
  ok(
    'en la normal sí salen los dos',
    (await R(() => [...R.V.ventanas][0].abierto?.datos?.lista?.filter(x => x.tipo === 'web').length)) === 2,
  );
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
});
