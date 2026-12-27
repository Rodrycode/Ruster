// El administrador de tareas: qué gasta cada pestaña, y cerrarla desde ahí.
const http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, pag, tam, foto, mira, va, panel, barra }) => {
  const s = http
    .createServer((q, w) => {
      w.writeHead(200, { 'content-type': 'text/html' });
      const n = q.url.slice(1);
      w.end(
        `<title>Web ${n}</title><h1>${n}</h1>` +
          (n === 'gorda' ? '<script>window.x=new Uint8Array(3e8).fill(7)</script>' : '') +
          (n === 'marco' ? `<iframe src="http://otra.test:${s.address().port}/dentro"></iframe>` : ''),
      );
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const W = (h, n) => `http://${h}:${s.address().port}/${n}`,
    abre = (u, o) => R((_, [u, o]) => void [...R.V.ventanas][0].nueva(u, o), [u, o]);
  await tam(1200, 860);
  await abre(W('gorda.test', 'gorda'));
  await abre(W('marco.test', 'marco'));
  await abre(W('cuelga.test', 'cuelga'));
  await abre(W('duerme.test', 'duerme'), { dormida: true, delante: false });
  await R((_, u) => void new R.V.Ventana({ privada: 'privada-prueba' }).nueva(u), W('secreta.test', 'secreta'));
  await dor(1500);
  await barra.locator('#menu').click();
  await panel.getByText('Administrador de tareas').click();
  const p = await pag('ruster://tareas/'),
    t = () => p.innerText('main'),
    mb = async n => {
      const x = await p.locator('.tareas .f', { hasText: n }).locator('> b').innerText();
      return parseFloat(x.replace('.', '').replace(',', '.')) * (/GB/.test(x) ? 1024 : 1);
    };
  ok('se abre desde el menú', p && (await hasta(async () => /Web gorda/.test(await t()))), p && (await t()));
  await dor(2300);
  const g = await mb('Web gorda'),
    m = await mb('Web marco');
  ok('la que gasta 300 MB lo dice', g > 280 && g < 480, g);
  ok('y va por delante de una normal', m > 5 && m < g, m);
  const total = await R(() => {
    const L = process.mainModule.require(process.env.APP + '/windows/tasks.js').lista([...R.V.ventanas][0]);
    return {
      n: L.filas.length,
      suma: L.memoria / 1048576,
      dormidas: L.dormidas.length,
      cero: L.filas.filter(f => !(f.memoria > 0)).map(f => f.titulo),
    };
  });
  ok('el total cuadra', total.suma > g && total.suma < 2600, total);
  ok('salen Ruster y su parte gráfica', /Barra y paneles/.test(await t()) && /Gráficos/.test(await t()), await t());
  ok('cuenta la dormida', total.dormidas === 1 && /una pestaña dormida/.test(await t()));
  ok('no enseña lo de una ventana privada', !/secreta/.test(await t()) && /ventana privada/.test(await t()));
  await mira('tareas', p);
  foto('tareas');
  await tam(620, 860);
  await dor(300);
  await mira('tareas estrecha', p);
  await tam(1200, 860);

  // Cerrar.
  const quedan = () => R(() => [...R.V.ventanas][0].pestanas.map(x => x.titulo).join());
  await p.locator('button[title="Cerrar «Web gorda»"]').click();
  ok('cierra la que se elige', await hasta(async () => !/gorda/.test(await quedan())), await quedan());
  ok('y se va de la lista', await hasta(async () => !/Web gorda/.test(await t())));
  // Una que no contesta.
  await R(() => {
    const x = [...R.V.ventanas][0].pestanas.find(y => /cuelga/.test(y.url));
    x.vista.webContents.executeJavaScript('setTimeout(() => { for (;;); }, 50)');
  });
  await hasta(async () => (await p.locator('.tareas .f', { hasText: 'Web cuelga' }).locator('.mucho').count()) > 0);
  await p.locator('button[title="Cerrar «Web cuelga»"]').click();
  ok('también una colgada', await hasta(async () => !/cuelga/.test(await quedan())), await quedan());
  s.close();
});
