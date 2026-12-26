// El portapapeles de verdad: una contraseña copiada se borra al rato, y se pega en «Descargar lista».
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, va }) => {
  const hay = () => R(({ clipboard }) => clipboard.readText()),
    copia = t => R(({ clipboard }, t) => clipboard.writeText(t), t);
  // Los 40 segundos no se esperan: se guarda lo que iba a hacerse y se hace cuando toque.
  await R(() => {
    R.D.claves.guarda('https://banco.test', 'ana', 'secreta-1');
    const antes = globalThis.setTimeout;
    globalThis.setTimeout = (f, ms, ...x) => (ms === 40000 ? ((R.luego = f), 0) : antes(f, ms, ...x));
  });
  const p = await va('ruster://claves/');
  await dor(400);
  const pide = async () => {
    await R(() => {
      R.luego = null;
    });
    await p.evaluate(() => ruster.di('clave-copia', { o: 'https://banco.test', u: 'ana' }));
  };
  await pide();
  ok('la contraseña se copia', (await hay()) === 'secreta-1');
  ok('y se borrará a los 40 segundos', await R(() => !!R.luego));
  await R(() => R.luego());
  ok('se borra', await hasta(async () => (await hay()) === ''), await hay());
  await pide();
  await copia('otra cosa');
  await R(() => R.luego());
  await dor(300);
  ok('lo copiado después no se toca', (await hay()) === 'otra cosa');

  await copia('https://a.test/uno.zip\nhttps://a.test/dos.zip');
  await barra.click('#bajar');
  await hasta(() => panel.locator('.des .mas').isVisible());
  await panel.locator('.des .mas').click();
  await hasta(() => panel.locator('.lista .mas').isVisible());
  await panel.locator('.lista .mas').click();
  const pegado = () => panel.locator('.lista textarea').inputValue();
  ok(
    'pegar en «Descargar lista»',
    await hasta(async () => /uno\.zip\s+.*dos\.zip/.test(await pegado())),
    await pegado(),
  );
  ok('y los cuenta', await hasta(async () => /2 archivos/.test(await panel.innerText('.dice'))));
});
