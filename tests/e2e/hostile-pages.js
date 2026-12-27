// Webs que intentan hacerse pasar por Ruster o por otra web: colarse en sus páginas, dejar una dirección falsa en la barra u ocupar la pantalla.
const http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, barra, foto }) => {
  const MALA = 'javascript:ruster.di("cambia",{motor:"x"});document.title="DENTRO"',
    colgadas = [];
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    const html = t => r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(t);
    if (u.pathname === '/salta') return r.writeHead(302, { location: 'ruster://' + u.searchParams.get('a') }).end();
    if (u.pathname === '/nada') return r.writeHead(204).end();
    if (u.pathname === '/colgada') return colgadas.push(r);
    if (u.pathname === '/va') return r.writeHead(302, { location: '/buena' }).end();
    if (u.pathname === '/buena') return html('<title>Buena</title><h1>Buena</h1>');
    html(`<title>Mala</title><h1>Mala</h1><button id=b style="width:300px;height:80px">Pulsa</button><script>
      b.onclick = () => { const w = open(location.hash.slice(1), '_blank'); setTimeout(() => { w.document.write('<h1>Entra en tu banco</h1>'); w.document.title = 'Tu banco' }, 300) }
    </script>`);
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://127.0.0.1:${s.address().port}`;
  const v = (f, x) =>
      R(new Function('_', 'x', 'const v = [...globalThis.R.V.ventanas][0], p = v.actual; return ' + f), x),
    va = async u => {
      await v('void v.carga(p, x)', u);
      await dor(500);
      await hasta(() => v('!p.cargando && !p.pide'), 4000);
      await dor(150);
    },
    dir = () => v('p.url'),
    real = () => v('p.vista.webContents.getURL()'),
    candado = () => barra.evaluate(() => document.getElementById('candado').getAttribute('class') === 'si'),
    pagina = () => v("p.vista.webContents.mainFrame.executeJavaScript('document.body.innerText')");

  // Saltar a una página de Ruster.
  await va(U + '/mala');
  await va(`${U}/salta?a=${encodeURIComponent('error/?c=caida&u=' + encodeURIComponent(MALA))}`);
  ok('un servidor no puede mandar a la página de error', !(await real()).startsWith('ruster:'), await real());
  await va(`${U}/salta?a=ajustes/`);
  ok('ni a los ajustes', !(await real()).startsWith('ruster:'), await real());
  await va(U + '/va');
  ok('las demás redirecciones siguen', (await dir()) === U + '/buena', await dir());

  // Aunque llegara, su botón no ejecuta nada.
  await va('ruster://error/?c=caida&u=' + encodeURIComponent(MALA));
  ok('la dirección mala no se queda', !/^javascript/i.test(await dir()), await dir());
  await v("p.vista.webContents.executeJavaScript(`document.getElementById('r').click()`)");
  await dor(900);
  ok('«Reintentar» no la ejecuta', (await v('p.vista.webContents.getTitle()')) !== 'DENTRO');
  await v('void v.carga(p, x)', MALA);
  await dor(400);
  ok('ni se puede cargar de otra forma', (await v('p.vista.webContents.getTitle()')) !== 'DENTRO');
  ok(
    'la página de error no puede pedir otras cosas',
    (await v(
      "p.vista.webContents.executeJavaScript(`ruster.di('ajustes').then(x => x === undefined || x === null)`)",
    )) === true,
  );
  await va('ruster://error/?c=-102&u=' + encodeURIComponent(U + '/buena'));
  ok('con una web de verdad, la barra la enseña', (await dir()) === U + '/buena', await dir());
  await v("p.vista.webContents.executeJavaScript(`document.getElementById('r').click()`)");
  ok('y «Reintentar» va', await hasta(async () => (await real()) === U + '/buena'), await real());

  // Una dirección que no es la de lo que se ve.
  await va(U + '/nada');
  ok('si la web no manda nada, vuelve la de antes', (await dir()) === U + '/buena', await dir());
  await v('void v.carga(p, x)', U + '/colgada');
  await dor(500);
  ok('mientras se espera, se ve adónde se va', (await dir()) === U + '/colgada');
  ok('pero sin candado', (await v('v.llegada(p)')) === false && !(await candado()));
  await v('p.vista.webContents.stop()');
  ok('y al parar, vuelve la de antes', await hasta(async () => (await dir()) === U + '/buena'), await dir());
  for (const [k, a] of [
    ['que no contesta', '/colgada'],
    ['que no manda nada', '/nada'],
  ]) {
    await va(`${U}/mala#${U}${a}`);
    await v('(v.elige(p), p.vista.webContents.focus())');
    const n = await v('v.pestanas.length');
    for (const type of ['mouseDown', 'mouseUp'])
      await v("p.vista.webContents.sendInputEvent({ type: x, x: 60, y: 130, button: 'left', clickCount: 1 })", type);
    ok('abre su ventana ' + k, await hasta(() => v(`v.pestanas.length === ${n + 1}`)));
    await dor(1000);
    ok('con el texto de la mala', (await pagina()).includes('Entra en tu banco'), await pagina());
    ok('y la barra no miente', (await dir()) === 'about:blank', await dir());
    ok('ni pone candado', !(await candado()));
    if (a === '/nada') foto('ventana');
    await v('void v.cierra(p)');
    await hasta(() => v(`v.pestanas.length === ${n}`));
  }

  // Pantalla completa.
  await va(U + '/buena');
  await v("p.vista.webContents.executeJavaScript('document.documentElement.requestFullscreen()', true)");
  await hasta(() => v('v.completa'));
  const aviso = await hasta(() => v("v.abierto?.tipo === 'aviso' && v.abierto.datos"));
  ok('a pantalla completa, dice qué web es y cómo salir', /127\.0\.0\.1.*Esc/.test(JSON.stringify(aviso)), aviso);
  await dor(300);
  foto('completa');
  await v("p.vista.webContents.executeJavaScript('document.exitFullscreen()')");
  await hasta(() => v('!v.completa'));
  for (const r of colgadas) r.destroy();
  s.close();
});
