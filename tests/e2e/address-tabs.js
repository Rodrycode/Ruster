// La barra de direcciones: ir a una pestaña abierta, la lista de todas y los buscadores con atajo.
const http = require('http');
require('./harness')(async ({ a, R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, caja, va, U }) => {
  const s = http
    .createServer((q, w) => {
      w.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      const u = new URL(q.url, 'http://x');
      w.end(`<title>${u.searchParams.get('t') || 'Busca ' + u.searchParams.get('q')}</title><h1>hola</h1>`);
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const W = `http://web.test:${s.address().port}/`,
    T = t => W + '?t=' + encodeURIComponent(t);
  await tam(1200, 860);
  await R(
    (_, [l, otra]) => {
      R.v = i => [...R.V.ventanas][i || 0];
      for (const u of l) R.v().nueva(u, { delante: false });
      new R.V.Ventana().nueva(otra);
      R.V.privada('http://secreta.test:1/');
    },
    [[T('Recetas de cocina'), T('Guía de Málaga')], T('Cocina en la otra ventana')],
  );
  await hasta(() =>
    R(() => R.v().pestanas.every(p => p.titulo || p.url === 'ruster://inicio/') && !!R.v(1).actual.titulo),
  );
  await R(() => {
    // Fijo: si la carga acaba después, pondría el suyo.
    Object.defineProperty(R.v(2).actual, 'titulo', { get: () => 'Cocina secreta', set() {} });
    R.v().w.focus();
  });
  const teclea = async (t, b = barra) => {
      await b.click('#u');
      await dor(80); // Al entrar se selecciona todo, un momento después.
      await b.press('#u', 'ControlOrMeta+a');
      await b.press('#u', 'Backspace');
      await b.locator('#u').pressSequentially(t, { delay: 30 });
      await dor(300);
    },
    filas = (i = 0) =>
      R((_, i) => (R.v(i).abierto?.datos?.lista || []).map(f => [f.tipo, f.titulo || f.texto, f.en || '']), i),
    actual = (i = 0) => R((_, i) => R.v(i).actual.titulo, i),
    donde = (b = barra) =>
      b.evaluate(() => (document.getElementById('donde').hidden ? '' : document.getElementById('donde').textContent));

  // Pestañas.
  await va(U + '/');
  await teclea('cocina');
  let f = await filas();
  ok('primero, buscar', f[0]?.join() === 'busca,cocina,', f);
  ok(
    'y las abiertas, también las de otra ventana',
    f
      .filter(x => x[0] === 'pestana')
      .map(x => x[1])
      .sort()
      .join() === 'Cocina en la otra ventana,Recetas de cocina',
    f,
  );
  ok('ninguna sale dos veces', f.length === 3, f);
  ok('ni las privadas', !/secreta/.test(JSON.stringify(f)));
  await mira('pestañas', panel);
  foto('pestanas');
  const antes = await R(() => R.v().pestanas.length);
  await panel.locator('.sug > div', { hasText: 'Recetas' }).click();
  ok('se salta pulsando', await hasta(async () => (await actual()) === 'Recetas de cocina'));
  ok('sin abrir otra', (await R(() => R.v().pestanas.length)) === antes);
  await teclea('malaga');
  await barra.press('#u', 'ArrowDown');
  ok('con las flechas, su dirección', (await barra.inputValue('#u')).startsWith('http://web.test'));
  await barra.press('#u', 'Enter');
  ok('e Intro', await hasta(async () => (await actual()) === 'Guía de Málaga'), await actual());
  ok(
    'la barra es la de esa página',
    await hasta(async () => (await barra.inputValue('#u')) === T('Guía de Málaga')),
    await barra.inputValue('#u'),
  );
  await teclea('cocina en la otra');
  await panel.locator('.sug > div', { hasText: 'Ir a la pestaña' }).click();
  ok('a otra ventana', await hasta(() => R(() => R.v(1).w.isFocused() || !R.v().w.isFocused())));
  // La que se completa sola: Intro la carga aquí, y con su botón se salta.
  await R((_, u) => {
    R.v().w.focus();
    R.D.visita(u, 'Recetas de cocina');
    R.D.visita(u, 'Recetas de cocina');
  }, T('Recetas de cocina'));
  await teclea(`web.test:${s.address().port}/?t=R`);
  const b = panel.locator('.ve');
  f = await filas();
  if (f[0][0] === 'web') {
    ok('la primera lleva un botón para saltar', (await b.count()) === 1, f);
    await mira('con botón', panel);
    foto('boton');
    await b.click();
    ok('y salta', await hasta(async () => /Recetas|Guía/.test(await actual())), await actual());
  } else ok('la primera se completa', false, f);

  // La lista de todas.
  await R(() => R.v().elige(R.v().pestanas[0]));
  await R(() => {
    for (const type of ['keyDown', 'keyUp'])
      R.v().wc.sendInputEvent({
        type,
        keyCode: 'A',
        modifiers: [process.platform === 'darwin' ? 'meta' : 'control', 'shift'],
      });
  });
  await hasta(async () => (await panel.locator('.pst').count()) === 1);
  await dor(300);
  await caja('lista');
  await mira('lista', panel);
  foto('lista');
  const l = await panel.locator('.pst .lis button b').allInnerTexts();
  ok('están todas, y la que se ve al final', l.length === 4 && l.at(-1) === 'Prueba' && !/secreta/.test(l.join()), l);
  await panel.locator('.pst input').fill('guia mal');
  await dor(100);
  ok('se busca', (await panel.locator('.pst .lis button').count()) === 1);
  await panel.press('.pst input', 'Enter');
  ok('Intro va a ella', await hasta(async () => (await actual()) === 'Guía de Málaga'));
  ok('y se cierra', await R(() => !R.v().abierto));
  await R(() => R.v().listaPestanas());
  await panel.locator('.pst input').fill('nada de nada');
  await mira('lista vacía', panel);
  ok('si no hay, lo dice', /Ninguna/.test(await panel.innerText('.pst')));
  await panel.press('.pst input', 'Escape');
  ok('Escape la cierra', await hasta(() => R(() => !R.v().abierto)));
  const suyas = await R(() =>
    R.v(2)
      .abiertas()
      .map(p => p.titulo)
      .join(),
  );
  ok('una privada solo ve las suyas', suyas === 'Cocina secreta', suyas);
  ok(
    'ni puede saltar a las demás',
    await R(() => {
      const x = R.v(1).actual,
        v = R.v(1);
      v.nueva();
      R.v(2).salta(x.id);
      const r = v.actual !== x;
      v.cierra(v.actual);
      return r;
    }),
  );

  // Buscadores propios.
  await R(() => {
    const { session } = process.mainModule.require('electron');
    R.pedidas = [];
    session.defaultSession.webRequest.onSendHeaders(d => R.pedidas.push(d.url));
  });
  await R(() => R.v().abreInterna('ruster://ajustes/#busqueda'));
  const j = await pag('ruster://ajustes/');
  await j.getByLabel('Nombre del buscador').fill('Mi web');
  await j.getByLabel('Atajo', { exact: true }).fill('w');
  await j.getByLabel('Dirección, con %s').fill(W + '?q=%s');
  await j.getByText('Añadir', { exact: true }).click();
  ok('un atajo repetido no vale', await hasta(async () => /ya es de Wikipedia/.test(await j.innerText('#av'))));
  await j.getByLabel('Atajo', { exact: true }).fill('mi');
  await j.getByText('Añadir', { exact: true }).click();
  ok('se añade', await hasta(async () => (await j.locator('.f', { hasText: 'mi · web.test' }).count()) === 1));
  await dor(300);
  await mira('ajustes', j);
  foto('ajustes');
  await tam(560, 800);
  await mira('ajustes estrecha', j);
  foto('ajustes-560');
  await tam(1200, 860);
  await R(() => void (R.pedidas = []));
  await teclea('mi gato & perro');
  ok('la barra dice dónde', (await donde()) === 'Mi web', await donde());
  f = await filas();
  ok('y las filas', f[0].join() === 'busca,gato & perro,Mi web' && f[1].join() === 'busca,mi gato & perro,', f);
  await mira('atajo', panel);
  await mira('atajo barra', barra);
  foto('atajo');
  ok('escribir no pide nada', !(await R(() => R.pedidas.length)), await R(() => R.pedidas));
  await barra.press('#u', 'Enter');
  ok(
    'busca ahí',
    await hasta(() => R((_, u) => R.v().actual.url === u, W + '?q=gato%20%26%20perro')),
    await R(() => R.v().actual.url),
  );
  ok('y ya no lo dice', (await donde()) === '');
  await hasta(async () => /Busca gato/.test(await actual()));
  await teclea('mi');
  ok('con solo el atajo se busca esa palabra', (await donde()) === '' && (await filas())[0].join() === 'busca,mi,');
  await barra.press('#u', 'Escape');
  await teclea('gat');
  f = await hasta(async () => {
    const l = await filas();
    return l.length > 1 && l;
  });
  ok(
    'lo buscado ahí vuelve a salir',
    f.some(x => x.join() === 'antes,gato & perro,Mi web'),
    f,
  );
  await barra.press('#u', 'Escape');
  // En la privada.
  const bp = await hasta(() => a.windows().findLast(p => /toolbar\.html.*privada/.test(p.url())));
  await teclea('mi gato', bp);
  ok('también en una privada', (await donde(bp)) === 'Mi web' && (await filas(2)).length === 2, await filas(2));
  await bp.press('#u', 'Escape');

  // El principal, cambiarlo y quitarlo.
  await R(() => {
    const v = R.v();
    v.w.focus();
    v.abreInterna('ruster://ajustes/#busqueda');
  });
  const k = await pag('ruster://ajustes/');
  await k.locator('select').first().selectOption('Mi web');
  ok(
    'puede ser el principal',
    await hasta(() => R((_, u) => R.D.direccion('hola que tal') === u, W + '?q=hola%20que%20tal')),
  );
  await k.locator('.f', { hasText: 'mi · web.test' }).getByText('Cambiar').click();
  await k.getByLabel('Nombre del buscador').fill('La mía');
  await k.getByText('Guardar', { exact: true }).first().click();
  ok('se cambia', await hasta(() => R(() => R.D.datos().buscador === 'La mía' && R.D.propios().length === 3)));
  await k.locator('.f', { hasText: 'La mía' }).getByText('Quitar').click();
  ok(
    'al quitarlo vuelve Google',
    await hasta(() => R(() => R.D.datos().buscador === 'Google' && R.D.propios().length === 2)),
  );
  s.closeAllConnections();
  s.close();
});
