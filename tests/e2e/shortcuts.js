// Todo lo que se abre con el teclado y desde cada línea del menú.
require('./harness')(async ({ a, R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, va, U, TEMA }) => {
  await tam(1200, 860);
  const nv = () => R(() => R.V.ventanas.size),
    limpia = async () => {
      await R(async () => {
        const l = [...R.V.ventanas];
        await R.cierra(...l.slice(1));
        const v = l[0];
        v.cierraPanel();
        if (v.claude) v.panelClaude();
        if (v.w.isFullScreen()) v.w.setFullScreen(false);
        if (v.wc?.isDevToolsOpened()) v.herramientas();
        v.elige(v.pestanas[0]);
        for (const p of v.pestanas.slice(1)) v.cierra(p);
        v.wc.setZoomLevel(0);
        v.wc.print = () => {
          R.imprime = (R.imprime || 0) + 1;
        };
        v.wc.focus();
      });
      await hasta(() => R(() => ![...R.V.ventanas][0].wc.isDevToolsOpened()));
      await dor(250);
    };
  const tecla = (k, m = []) =>
    R(
      (_, [k, m]) => {
        const wc = [...R.V.ventanas][0].wc;
        for (const type of ['keyDown', 'keyUp']) wc.sendInputEvent({ type, keyCode: k, modifiers: m });
      },
      [k, m],
    );
  const url = u => () => R((_, u) => [...R.V.ventanas].some(v => v.pestanas.some(p => p.url.startsWith(u))), u),
    pan = t => () => R((_, t) => [...R.V.ventanas][0].abierto?.tipo === t, t),
    C = ['control'],
    S = ['control', 'shift'];
  const dos = async () => (await nv()) === 2,
    dlg = () => R(() => R.dialogos.length > 0);
  await va(U + '/');
  await dor(400);
  await limpia();
  for (const [n, k, m, f] of [
    ['pestaña', 'T', C, () => R(() => [...R.V.ventanas][0].pestanas.length === 2)],
    ['ventana', 'N', C, dos],
    ['privada', 'N', S, dos],
    ['historial', 'H', C, url('ruster://historial')],
    ['descargas', 'J', C, url('ruster://descargas')],
    ['marcadores', 'O', S, url('ruster://favoritos')],
    ['ajustes', ',', C, url('ruster://ajustes')],
    ['buscar', 'F', C, pan('buscar')],
    ['código', 'U', C, url('view-source:')],
    ['imprimir', 'P', C, () => R(() => R.imprime > 0)],
    ['acercar', '+', C, () => R(() => [...R.V.ventanas][0].wc.getZoomLevel() > 0)],
    ['herramientas', 'F12', [], () => R(() => [...R.V.ventanas][0].wc.isDevToolsOpened())],
    ['guardar', 'S', C, dlg],
    ['F11', 'F11', [], () => R(() => [...R.V.ventanas][0].w.isFullScreen())],
  ]) {
    await R(() => {
      R.dialogos = [];
      R.imprime = 0;
    });
    await tecla(k, m);
    ok('tecla ' + n, await hasta(f, 3500));
    await limpia();
  }
  const abre = async () => {
    await barra.click('#menu');
    await hasta(pan('menu'));
    await dor(200);
  };
  for (const [t, f] of [
    ['Nueva pestaña', () => R(() => [...R.V.ventanas][0].pestanas.length === 2)],
    ['Nueva ventanaCtrl', dos],
    ['Nueva ventana privadaCtrl', dos],
    ['Historial', url('ruster://historial')],
    ['Marcadores', url('ruster://favoritos')],
    ['Descargas', url('ruster://descargas')],
    ['Contraseñas', url('ruster://claves')],
    ['Pantalla completa', () => R(() => [...R.V.ventanas][0].w.isFullScreen())],
    ['Buscar en la página', pan('buscar')],
    ['Imprimir', () => R(() => R.imprime > 0)],
    ['Guardar como PDF', dlg],
    ['Guardar página como', dlg],
    ['Panel de Claude', () => R(() => !![...R.V.ventanas][0].claude)],
    ['Herramientas', () => R(() => [...R.V.ventanas][0].wc.isDevToolsOpened())],
    ['Ajustes', url('ruster://ajustes')],
    ['Volver a abrir', () => R(() => [...R.V.ventanas][0].pestanas.length === 2)],
  ]) {
    await R(() => {
      R.dialogos = [];
      R.imprime = 0;
    });
    await abre();
    await panel.locator('.men button').filter({ hasText: t }).first().click();
    ok('menú ' + t, await hasta(f, 3500));
    await limpia();
  }
  await R(() => {
    R.C.anade([{ url: 'https://a.test/', titulo: 'Uno' }]);
  });
  ok('con un marcador sale la barra', await R(() => [...R.V.ventanas][0].verBarra()));
  await abre();
  await panel.locator('.men button').filter({ hasText: 'Barra de marcadores' }).click();
  await dor(300);
  ok('menú barra', (await R(() => [...R.V.ventanas][0].verBarra())) === false);
  await limpia();
  // Botones de la barra.
  await va(U + '/');
  await dor(200);
  await va(U + '/dos');
  await dor(300);
  await barra.click('#atras');
  ok('atrás', await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, U + '/')));
  await dor(200);
  await barra.click('#adelante');
  ok('adelante', await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, U + '/dos')));
  await barra.click('#recarga');
  await dor(300);
  await tecla('D', C);
  ok('tecla guardar', await hasta(pan('guardar')));
  await limpia();
  await barra.click('#estrella');
  ok('estrella', await hasta(pan('guardar')));
  await limpia();
  await barra.click('#casa');
  ok('inicio', await hasta(url('ruster://inicio')));
  await barra.click('#claude');
  ok('botón de Claude', await hasta(() => R(() => !![...R.V.ventanas][0].claude)));
  await limpia();
  await barra.fill('#u', U + '/dos');
  await barra.press('#u', 'Enter');
  ok('escribir una dirección', await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, U + '/dos')));
});
