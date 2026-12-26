// El tema: se elige en Ajustes, y cambian a la vez la barra, los paneles, las páginas de Ruster y las webs.
const fs = require('fs'),
  path = require('path');
// Un perfil de antes, con el tema elegido en la página de inicio.
fs.writeFileSync(path.join(process.env.DATA_DIR, 'datos.json'), JSON.stringify({ vistaInicio: { tema: 'oscuro' } }));
require('./harness')(async ({ R, ok, dor, hasta, pag, barra, panel, foto, va, U }) => {
  const primera = await R(() => R.primera);
  ok('se abre ya en el elegido en el inicio', primera.join().toLowerCase() === 'dark,#202124', primera);

  const es = p => p.evaluate(() => (matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro')),
    fondo = p => p.evaluate(() => getComputedStyle(document.body).backgroundColor),
    claroEs = t => {
      const [r, g, b] = t.match(/\d+/g).map(Number);
      return r + g + b > 384;
    },
    // Otra ventana con una web, una privada y una página que no contesta: todas abiertas mientras se cambia.
    abiertas = await R((_, u) => {
      const otra = new R.V.Ventana();
      otra.nueva(u + '/dos');
      otra.nueva('ruster://inicio/', { delante: false });
      otra.nueva(u + '/corta');
      R.V.privada('ruster://inicio/');
      return R.V.ventanas.size;
    }, U);
  ok('tres ventanas', abiertas === 3);
  const web = await pag(U + '/dos'),
    error = await pag('ruster://error/'),
    inicio = await pag('ruster://inicio/');
  const p = await va('ruster://ajustes/#aspecto'),
    sel = p.locator('select[aria-label=Tema]');
  await sel.waitFor();
  ok('va el primero', await p.evaluate(() => !!document.querySelector('main section .f').querySelector('select')));
  ok('sale el que está puesto', (await sel.inputValue()) === 'oscuro');
  for (const t of ['claro', 'oscuro']) {
    await sel.selectOption(t);
    for (const [n, q] of Object.entries({ barra, panel, ajustes: p, web, error, inicio }))
      ok(`${t}: ${n}`, await hasta(async () => (await es(q)) === t));
    for (const [n, q] of Object.entries({ barra, ajustes: p, error }))
      ok(`${t}: fondo de ${n}`, claroEs(await fondo(q)) === (t === 'claro'), await fondo(q));
    const v = await R(() => [...R.V.ventanas].map(v => [!!v.privada, v.w.getBackgroundColor().toLowerCase()]));
    ok(
      `${t}: fondo de las ventanas`,
      v.every(([priv, c]) => c === (priv ? '#2f2741' : t === 'claro' ? '#ffffff' : '#202124')),
      v,
    );
    ok(`${t}: guardado`, (await R(() => R.D.datos().tema)) === t);
    await R(() => [...R.V.ventanas][0].w.moveTop());
    await dor(300);
    foto(t);
  }
  // Automático: el del sistema, que aquí no se puede cambiar; se comprueba que se le deja mandar.
  await sel.selectOption('sistema');
  ok('automático', await hasta(() => R(({ nativeTheme }) => nativeTheme.themeSource === 'system')));
  await p.evaluate(() => ruster.di('ajuste', { k: 'tema', v: 'morado' }));
  ok('otro valor no se acepta', (await R(() => R.D.datos().tema)) === 'sistema');

  // Una web sin fondo propio sigue en blanco, y la página de Ruster que venga después, en oscuro.
  await sel.selectOption('oscuro');
  const pixel = () =>
    R(async () => {
      const im = await [...R.V.ventanas][0].actual.vista.webContents.capturePage(),
        { width: w, height: h } = im.getSize(),
        b = im.toBitmap(),
        i = ((h - 20) * w + (w >> 1)) * 4;
      return [...b.subarray(i, i + 3)].join();
    });
  await va('data:text/html,<title>Sin fondo</title>Sin fondo');
  ok('una web sin fondo, en blanco', await hasta(async () => (await pixel()) === '255,255,255'), await pixel());
  foto('web-sin-fondo');
  await va('ruster://historial/');
  ok('y al volver a Ruster, oscuro', await hasta(async () => (await pixel()) !== '255,255,255'), await pixel());
});
