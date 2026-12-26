// La página de inicio original: es la de serie, se cambia en Ajustes al momento y enseña las ocho webs más visitadas.
require('./harness')(async ({ a, R, ok, dor, hasta, pag, barra, tam, foto, mira, va, U, TAMS }) => {
  await tam(1200, 860);
  ok('de serie, la original', (await R(() => R.D.datos().tipoInicio)) === 'tradicional');
  await R(() => {
    R.C.crea({ nombre: 'Lecturas' });
    R.C.pon({ url: 'https://guardada.test/', titulo: 'Guardada', a: R.C.propias().at(-1).id });
  });
  const columnas = () => R(() => JSON.stringify([R.D.datos().columnas, R.D.datos().paginas, R.D.datos().vistaInicio])),
    antes = await columnas();

  // Con el inicio abierto en otra ventana, en una privada y en una web que no se tiene que recargar.
  await R((_, u) => {
    const v = new R.V.Ventana();
    v.nueva('ruster://inicio/');
    v.nueva(u + '/dos');
    R.V.privada('ruster://inicio/');
  }, U);
  const web = await pag(U + '/dos');
  await dor(800);
  await web.evaluate(() => {
    window.sigue = true;
  });
  const inicios = () => a.windows().filter(p => !p.isClosed() && p.url() === 'ruster://inicio/'),
    son = clase =>
      Promise.all(inicios().map(p => p.evaluate(() => !!document.querySelector('.donar')))).then(
        l => l.length === 2 && l.every(x => x === (clase === 'tradicional')),
      );
  let p = await va('ruster://ajustes/');
  const sel = p.locator('select[aria-label="Página de nueva pestaña"]');
  await sel.waitFor();
  ok('sale la que está puesta', (await sel.inputValue()) === 'tradicional');
  ok('primero, la original', (await sel.innerText()).trim() === 'Original\nColumnas', await sel.innerText());
  await mira('ajustes', p);
  await sel.selectOption('avanzada');
  ok('cambian las abiertas, también la privada', await hasta(() => son('avanzada')));
  await sel.selectOption('tradicional');
  ok('y vuelven', await hasta(() => son('tradicional')));
  ok('la web no se recarga', await web.evaluate(() => window.sigue === true));
  await p.evaluate(() => ruster.di('ajuste', { k: 'tipoInicio', v: 'otra' }));
  ok('otro valor no se acepta', (await R(() => R.D.datos().tipoInicio)) === 'tradicional');
  await R(() => R.cierra(...[...R.V.ventanas].slice(1)));

  // Sin historial no queda un hueco.
  await R(() => {
    R.D.datos().historial = [];
  });
  p = await va('ruster://inicio/');
  await dor(400);
  ok('sin historial, nada bajo el buscador', !(await p.locator('nav').isVisible()));

  // Doce webs, unas más visitadas que otras: salen las ocho con más visitas.
  await R(() => {
    const punto = c =>
      'data:image/svg+xml;base64,' +
      Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="12" fill="${c}"/></svg>`,
      ).toString('base64');
    for (let i = 0; i < 12; i++)
      for (let v = 0; v < (i === 5 ? 20 : i + 1); v++) R.D.visita(`https://web${i}.test/ruta${v}`, 'Página ' + v);
    for (const i of [5, 11, 9]) R.V.ponIcono(`https://web${i}.test/`, punto(i === 5 ? '#e5262b' : '#1a73e8'));
  });
  p = await va('ruster://historial/');
  p = await va('ruster://inicio/');
  const urls = () => p.locator('nav a').evaluateAll(l => l.map(x => +/web(\d+)/.exec(x.href)?.[1]));
  ok('las ocho más visitadas', await hasta(async () => (await urls()).join() === '5,11,10,9,8,7,6,4'), await urls());
  const forma = () =>
    p.locator('nav a').evaluateAll(l => {
      const filas = new Map();
      for (const x of l) {
        const y = Math.round(x.getBoundingClientRect().top);
        filas.set(y, (filas.get(y) || 0) + 1);
      }
      return [...filas.values()].join();
    });
  ok('con el nombre de la web', (await p.locator('nav a').first().innerText()).trim() === 'web5.test');
  ok('cuatro y cuatro', (await forma()) === '4,4', await forma());
  ok(
    'en un círculo, con el favicon centrado',
    await p.locator('nav a').evaluateAll(l =>
      l.every(x => {
        const b = x.querySelector('b'),
          r = b.getBoundingClientRect(),
          i = b.querySelector('img')?.getBoundingClientRect();
        return (
          getComputedStyle(b).borderRadius === '50%' &&
          r.width === 44 &&
          r.height === 44 &&
          (!i || (Math.abs(i.x + i.width / 2 - r.x - 22) < 1 && Math.abs(i.y + i.height / 2 - r.y - 22) < 1))
        );
      }),
    ),
  );
  ok('tres con su favicon', (await p.locator('nav img').count()) === 3);
  for (const [w, h] of [...TAMS, [390, 640]]) {
    await tam(w, h);
    await mira('original ' + w, p);
    foto('original-' + w);
  }
  ok('estrecha, de dos en dos', (await forma()) === '2,2,2,2', await forma());
  await tam(1200, 860);

  // Se pone al día sola, y una oculta en Más visitado no sale.
  await R(() => {
    for (let v = 0; v < 12; v++) R.C.quita(`https://web11.test/ruta${v}`, 'frecuentes');
  });
  ok('sin las ocultas', await hasta(async () => (await urls()).join() === '5,10,9,8,7,6,4,3'), await urls());
  await R(() => {
    R.V.privada();
  });
  await dor(1200);
  const q = a.windows().findLast(p => p.url() === 'ruster://inicio/' && p !== inicios()[0]);
  ok(
    'privada: solo el buscador',
    (await q.locator('.donar').count()) === 1 &&
      (await q.locator('nav a').count()) === 0 &&
      (await q.evaluate(async () => (await ruster.di('inicio')).webs.length)) === 0,
  );
  foto('privada');
  await R(() => R.cierra([...R.V.ventanas].at(-1)));

  // Se abre lo que se pulsa, y se busca desde ella.
  await R((_, u) => {
    for (let i = 0; i < 30; i++) R.D.visita(u + '/dos?' + i, 'Dos');
  }, U);
  p = await va('ruster://historial/');
  p = await va('ruster://inicio/');
  await p.locator('nav a').first().click();
  ok('al pulsarla se abre', await pag(U + '/'));
  p = await va('ruster://inicio/');
  await p.fill('input', U + '/entrar');
  await p.press('input', 'Enter');
  ok('el buscador', await pag(U + '/entrar'));

  // Al borrar el historial desaparecen, y al pasar a la de columnas todo está como estaba.
  p = await va('ruster://ajustes/#privacidad');
  await p.locator('button.b').filter({ hasText: 'Borrar' }).click();
  await dor(500);
  p = await va('ruster://inicio/');
  await dor(400);
  ok('borrado el historial, no queda ninguna', (await p.locator('nav a').count()) === 0);
  p = await va('ruster://ajustes/');
  await dor(400);
  foto('ajustes');
  await p.locator('select[aria-label="Página de nueva pestaña"]').selectOption('avanzada');
  p = await va('ruster://inicio/');
  ok('las columnas siguen', await hasta(async () => /Lecturas/.test(await p.innerText('#cols'))));
  ok('y nada ha cambiado en ellas', (await columnas()) === antes, await columnas());
  ok('la barra sigue viva', await barra.evaluate(() => !!document.getElementById('u')));
});
