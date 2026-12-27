// El vídeo flotante: cuándo sale su botón, qué vídeo saca y que la página se queda como estaba.
const fs = require('fs'),
  http = require('http'),
  path = require('path');
require('./harness')(async ({ R, ok, dor, hasta, barra, va, foto }) => {
  const mp4 = fs.readFileSync(path.join(__dirname, '../fixtures/short.mp4')),
    V = (id, mas = '') => `<video id=${id} muted autoplay loop playsinline src=/v.mp4 ${mas}></video>`,
    P = {
      '/tapado': `<title>Tapado</title><style>div{position:relative;width:480px}b{position:absolute;inset:0}</style><div>${V('a', 'width=480 height=270 disablepictureinpicture')}<b></b></div><p>texto`,
      '/marco': `<title>Marco</title><iframe width=520 height=320 src="http://127.0.0.1:PUERTO/dentro"></iframe>`,
      '/dentro': V('d', 'width=480 height=270'),
      '/dos': `<title>Dos</title>${V('chico', 'width=240 height=135')}${V('grande', 'width=480 height=270')}`,
      '/sombra': `<title>Sombra</title><p id=s></p><script>s.attachShadow({mode:'open'}).innerHTML='${V('z', 'width=480 height=270')}'</script>`,
      '/nada': `<title>Nada</title>${V('m', 'width=80 height=45')}${V('o', 'width=480 height=270 style=opacity:0')}`,
    };
  const s = http
    .createServer((q, w) => {
      if (q.url === '/v.mp4') {
        const [, a = 0, b = ''] = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '') || [],
          fin = b ? +b : mp4.length - 1;
        w.writeHead(206, {
          'content-type': 'video/mp4',
          'accept-ranges': 'bytes',
          'content-range': `bytes ${a}-${fin}/${mp4.length}`,
        });
        return w.end(mp4.subarray(+a, fin + 1));
      }
      w.writeHead(P[q.url] ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
      w.end('<!doctype html>' + (P[q.url] || '').replace('PUERTO', s.address().port));
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const S = `http://localhost:${s.address().port}`,
    b = barra.locator('#flotante'),
    sale = si => hasta(async () => (await b.isVisible()) === si, 8000),
    pulsada = si => hasta(async () => /(^| )si( |$)/.test(await b.getAttribute('class')) === si, 8000),
    fuera = p => p.evaluate(() => document.pictureInPictureElement?.id || '');

  let p = await va(S + '/tapado');
  ok('sale el botón con un vídeo en marcha', await sale(true));
  ok(
    'sin pedirlo, la página está como la escribieron',
    await p.evaluate(() => document.querySelector('#a').disablePictureInPicture),
  );
  await b.click();
  ok('lo saca aunque la página lo prohíba', (await pulsada(true)) && (await fuera(p)) === 'a');
  ok('y lo dice', (await b.getAttribute('title')) === 'Devolver el vídeo a la página');
  foto('fuera');
  await b.click();
  ok('vuelve a la página', (await pulsada(false)) && (await fuera(p)) === '');
  ok(
    'que vuelve a prohibirlo',
    await hasta(() => p.evaluate(() => document.querySelector('#a').disablePictureInPicture)),
  );

  // El menú del botón derecho: se mira qué lleva sin abrirlo.
  await R(({ Menu }) => {
    const o = Menu.buildFromTemplate;
    R.menus = [];
    Menu.buildFromTemplate = m => {
      R.menus.push(m);
      const x = o.call(Menu, m);
      x.popup = () => {};
      return x;
    };
  });
  const menu = async (x, y) => {
    await R(() => (R.menus.length = 0));
    await p.mouse.click(x, y, { button: 'right' });
    return hasta(() => R(() => R.menus.at(-1)?.map(i => i.label || '-')));
  };
  ok('en el menú, aunque algo tape el vídeo', (await menu(200, 100)).includes('Vídeo flotante'));
  await R(() =>
    R.menus
      .at(-1)
      .find(i => i.label === 'Vídeo flotante')
      .click(),
  );
  ok('y desde ahí también sale', (await pulsada(true)) && (await fuera(p)) === 'a');
  ok('estando fuera, el menú lo devuelve', (await menu(200, 100)).includes('Devolver el vídeo a la página'));
  await R(() =>
    R.menus
      .at(-1)
      .find(i => /^Devolver/.test(i.label))
      .click(),
  );
  ok('y vuelve', await pulsada(false));
  ok('lejos del vídeo no sale en el menú', !(await menu(600, 400)).some(x => /vídeo/i.test(x)));

  await p.evaluate(() => document.querySelector('#a').pause());
  ok('parado, se va el botón', await sale(false));
  await p.evaluate(() => document.querySelector('#a').play());
  ok('y vuelve con él', await sale(true));
  await p.evaluate(() => document.querySelector('#a').remove());
  ok('si la página lo quita, también se va', await sale(false));

  p = await va(S + '/marco');
  ok('en un marco de otra web', await sale(true));
  await b.click();
  const m = p.frames().find(f => f.url().endsWith('/dentro'));
  ok('lo saca de él', (await pulsada(true)) && (await fuera(m)) === 'd');
  // En otra pestaña sigue fuera, y al cerrar la suya se va.
  await R((_, u) => [...R.V.ventanas][0].nueva(u), S + '/nada');
  ok('sin vídeos a la vista no hay botón', await sale(false));
  await dor(1500);
  ok('ni para uno pequeño o escondido', !(await b.isVisible()));
  ok('el de la otra pestaña sigue fuera', (await fuera(m)) === 'd');
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.elige(v.pestanas[0]);
  });
  ok('al volver, el botón lo sabe', await pulsada(true));

  p = await va(S + '/dos');
  ok('otra página empieza sin nada fuera', (await sale(true)) && (await pulsada(false)));
  await dor(1200);
  await b.click();
  ok('de dos, el más grande', (await pulsada(true)) && (await fuera(p)) === 'grande');
  await b.click();
  await pulsada(false);

  p = await va(S + '/sombra');
  ok('dentro de un componente', await sale(true));
  await b.click();
  ok('también sale', await pulsada(true));
  s.closeAllConnections();
  s.close();
});
