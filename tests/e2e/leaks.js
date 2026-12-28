// Contraseñas filtradas y buscar con una imagen. Have I Been Pwned, de mentira.
require('./harness')(async ({ R, ok, dor, hasta, va, foto, mira, tam }) => {
  await tam(1200, 860);
  await R(() => {
    const F = process.mainModule.require(process.env.APP + '/storage/leaks.js');
    R.pedidos = [];
    F.mandos.trae = async p => {
      R.pedidos.push(p);
      return F.huella('123456').slice(5) + ':42000\n';
    };
    R.D.claves.guarda('https://mala.test', 'ana', '123456');
    R.D.claves.guarda('https://buena.test', 'ana', 'Muy-larga-y-rara-77');
  });
  let p = await va('ruster://claves/');
  await dor(500);
  ok('apagado de serie: no pregunta', (await R(() => R.pedidos.length)) === 0);
  await p.locator('input.i').click();
  ok(
    'encendido, avisa de la mala',
    await hasta(async () => /Cámbialas[^]*mala\.test[^]*42\.?000 veces/.test(await p.innerText('main'))),
    await p.innerText('main'),
  );
  ok('solo de esa', (await p.getByText('Cambiarla').count()) === 1);
  ok('y solo manda un trozo', await R(() => R.pedidos.length === 2 && R.pedidos.every(x => x.length === 5)));
  await dor(300);
  await mira('filtradas', p);
  foto('filtradas');
  await p.getByText('Cambiarla').click();
  ok(
    'lleva a donde se cambia',
    await hasta(() =>
      R(() => [...R.V.ventanas][0].pestanas.some(x => x.url === 'https://mala.test/.well-known/change-password')),
    ),
  );

  // La imagen.
  const menu = srcURL =>
    R(({ Menu }, srcURL) => {
      const antes = Menu.buildFromTemplate;
      Menu.buildFromTemplate = t => ({ popup: () => (R.menu = t) });
      const v = [...R.V.ventanas][0];
      v.menuPagina(v.actual, { mediaType: 'image', srcURL, editFlags: {}, selectionText: '', x: 1, y: 1 });
      Menu.buildFromTemplate = antes;
      const m = R.menu.find(x => x.label === 'Buscar esta imagen en');
      return { si: m.enabled, l: m.submenu.map(x => x.label) };
    }, srcURL);
  const m = await menu('https://fotos.test/a b.jpg?x=1&y=2');
  ok('se puede elegir buscador', m.si && ['Google Lens', 'Bing', 'TinEye', 'Yandex'].every(x => m.l.includes(x)), m);
  ok(
    'y dice qué se manda',
    m.l.some(x => /Se le manda/.test(x || '')),
  );
  ok(
    'una de casa o incrustada, no',
    !(await menu('http://192.168.1.9/a.jpg')).si && !(await menu('data:image/png;base64,AA')).si,
  );
  await menu('https://fotos.test/a.jpg?x=1&y=2');
  await R(() => R.menu.find(x => x.label === 'Buscar esta imagen en').submenu[2].click());
  ok(
    'la dirección va entera',
    await hasta(() =>
      R(() =>
        [...R.V.ventanas][0].pestanas.some(
          x => x.url === 'https://tineye.com/search?url=' + encodeURIComponent('https://fotos.test/a.jpg?x=1&y=2'),
        ),
      ),
    ),
  );
});
