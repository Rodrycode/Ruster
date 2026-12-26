// Abrir y cerrar ventanas de todas las formas, como una persona.
require('./harness')(async ({ R, ok, dor, U, hasta, a }) => {
  let vivo = true;
  a.process().on('exit', (c, s) => {
    vivo = false;
    console.log('· SALE', c, s);
  });
  for (const [n, priv, panel, tabs] of [
    ['normal', 0, 0, 1],
    ['normal con panel', 0, 1, 1],
    ['normal tres pestañas', 0, 0, 3],
    ['privada', 1, 0, 1],
    ['privada con panel', 1, 1, 1],
    ['privada tres pestañas', 1, 0, 3],
    ['privada otra vez', 1, 1, 2],
  ]) {
    if (!vivo) break;
    await R(
      (_, [u, priv, tabs]) => {
        const v = priv ? (R.V.privada(u), [...R.V.ventanas].at(-1)) : new R.V.Ventana();
        if (!v.actual) v.nueva(u);
        for (let i = 1; i < tabs; i++) v.nueva(u);
      },
      [U + '/', priv, tabs],
    );
    await dor(700);
    if (panel)
      await R(() => {
        const v = [...R.V.ventanas].at(-1);
        v.abre('bajar', { titulo: 'x' });
      });
    await dor(300);
    await R(() => {
      [...R.V.ventanas].at(-1).w.close();
    }).catch(() => {});
    await dor(900);
    ok(
      n,
      vivo &&
        (await R(
          () =>
            R.V.ventanas.size === 1 &&
            process.mainModule.require('electron').BrowserWindow.getAllWindows().length === 1,
        ).catch(() => false)),
    );
    if (vivo)
      console.log(
        '·',
        n,
        'contenidos vivos',
        await R(() => process.mainModule.require('electron').webContents.getAllWebContents().length).catch(() => 'x'),
      );
  }
});
