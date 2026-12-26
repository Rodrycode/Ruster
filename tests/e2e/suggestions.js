// Lo que sale al escribir en la barra: los iconos, completar la dirección, el teclado y quitar una fila.
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, tam, foto, mira, va, U, TAMS }) => {
  await tam(1200, 860);
  await va(U + '/dos');
  await dor(300);
  const punto =
    'data:image/svg+xml;base64,' +
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="red"/></svg>',
    ).toString('base64');
  await R((_, punto) => {
    const G = q => 'https://www.google.com/search?q=' + encodeURIComponent(q);
    R.D.visita(G('zorro ártico'), 'zorro ártico - Buscar con Google');
    R.D.visita('https://otra.test/', 'Todo sobre el zorro <b>rojo</b>');
    R.D.visita('https://www.zorros.test/@madriguera/fotos', 'Fotos de zorros');
    R.D.visita('https://www.zorros.test/@madriguera/fotos', 'Fotos de zorros');
    R.C.anade([{ url: 'https://zoo.test/', titulo: 'Zoo' }]);
    R.V.ponIcono('https://www.zorros.test/', punto);
  }, punto);
  const valor = () => barra.locator('#u').evaluate(e => [e.value, e.selectionStart, e.selectionEnd]),
    es = (...x) => hasta(async () => (await valor()).join('|') === x.join('|')),
    teclea = t => barra.locator('#u').pressSequentially(t, { delay: 40 }),
    limpia = async () => {
      await barra.click('#u');
      await barra.press('#u', 'ControlOrMeta+a');
      await barra.press('#u', 'Backspace');
      await dor(150);
    },
    filas = () =>
      panel.evaluate(() => [...document.querySelectorAll('.sug > div')].map(d => d.querySelector('span').textContent)),
    marcada = () => panel.evaluate(() => [...document.querySelectorAll('.sug > div')].findIndex(d => d.matches('.m'))),
    emblema = () =>
      barra.evaluate(() =>
        document.getElementById('fav').hidden ? document.getElementById('candado').className.baseVal : 'fav',
      ),
    ultima = () => R(() => [...R.V.ventanas][0].actual.url);

  // Escribir no pide nada a ninguna web.
  await R(({ session }) => {
    R.pedidas = [];
    session.defaultSession.webRequest.onSendHeaders(d => R.pedidas.push(d.url));
  });
  await limpia();
  await teclea('zorr');
  ok('completa lo que falta, seleccionado', await es('zorros.test/@madriguera/fotos', 4, 29), await valor());
  ok(
    'en orden',
    (await filas()).join('|') === 'Fotos de zorros|zorr|zorro ártico|Todo sobre el zorro <b>rojo</b>',
    await filas(),
  );
  ok('la primera, marcada', (await marcada()) === 0);
  ok(
    'todas con icono',
    await panel.evaluate(() =>
      [...document.querySelectorAll('.sug > div')].every(d => d.querySelector(':scope > img, :scope > svg')),
    ),
  );
  ok('la web, con el suyo', (await panel.locator('.sug > div').first().locator('img').count()) === 1);
  ok('y también en la barra', (await emblema()) === 'fav', await emblema());
  ok(
    'lo escrito, resaltado',
    (await panel.locator('.sug > div').first().locator('b').allInnerTexts()).join() === 'zorr,zorr',
  );
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await limpia();
    await teclea('zorr');
    await dor(300);
    await mira('sugerencias ' + w, panel);
    foto('zorr-' + w);
  }
  await tam(1200, 860);
  await limpia();
  await teclea('zorros.te');
  ok('se sigue escribiendo encima', await es('zorros.test/@madriguera/fotos', 9, 29), await valor());
  await barra.press('#u', 'Backspace');
  ok('borrar quita lo añadido y no vuelve a completar', await es('zorros.te', 9, 9), await valor());
  await dor(400);
  ok('ni pasado un rato', (await valor())[0] === 'zorros.te');
  ok('y entonces manda lo escrito', (await filas())[0] === 'zorros.te', await filas());
  await limpia();
  await teclea('zoquete');
  ok('escribir deprisa no pierde letras', await es('zoquete', 7, 7), await valor());
  ok('ninguna petición', !(await R(() => R.pedidas.length)), await R(() => R.pedidas));

  // Las flechas dan la vuelta, y Escape lo deja como estaba.
  await limpia();
  await teclea('zorr');
  await es('zorros.test/@madriguera/fotos', 4, 29);
  await barra.press('#u', 'ArrowDown');
  ok('abajo: buscar lo escrito', (await valor())[0] === 'zorr' && (await hasta(async () => (await marcada()) === 1)));
  ok('con la lupa', (await emblema()) === 'lupa');
  await barra.press('#u', 'ArrowDown');
  ok('la búsqueda de antes', (await valor())[0] === 'zorro ártico');
  await barra.press('#u', 'ArrowDown');
  ok('una web sin icono, el globo', (await valor())[0] === 'https://otra.test/' && (await emblema()) === 'globo');
  await barra.press('#u', 'ArrowDown');
  ok('y vuelta a la primera', (await valor())[0] === 'zorros.test/@madriguera/fotos');
  await barra.press('#u', 'ArrowUp');
  ok('hacia arriba', (await valor())[0] === 'https://otra.test/');
  await barra.press('#u', 'Escape');
  ok('Escape', (await valor())[0] === U + '/dos' && (await emblema()) === 'no', [await valor(), await emblema()]);
  ok('y cierra la lista', await hasta(() => R(() => ![...R.V.ventanas][0].abierto)));

  // Quitar una fila: la lista sigue abierta y la barra, con lo escrito.
  await limpia();
  await teclea('zorr');
  await dor(300);
  await panel.locator('.sug > div').nth(2).hover();
  await panel.locator('.sug > div').nth(2).locator('button').click();
  ok('quitar una búsqueda', await hasta(async () => !(await filas()).includes('zorro ártico')), await filas());
  await dor(700);
  ok('sigue abierta', await R(() => [...R.V.ventanas][0].abierto?.tipo === 'sugerencias'));
  ok('y se puede seguir', (await valor())[0] === 'zorr', await valor());
  ok('ya no está en el historial', !(await R(() => R.D.datos().historial.some(h => /rtico/.test(h.url)))));
  await barra.press('#u', 'End');
  await teclea('o');
  ok('lo guardado no se quita desde aquí', await hasta(async () => (await filas()).length > 0));
  await limpia();
  await teclea('zoo');
  await hasta(async () => (await filas())[0] === 'Zoo');
  ok('un marcador va sin ×', !(await panel.locator('.sug > div').first().locator('button').count()));

  // Intro va a lo marcado.
  await limpia();
  await teclea(U.replace('http://', '') + '/d');
  await hasta(async () => /\/dos$/.test((await valor())[0]));
  await barra.press('#u', 'Enter');
  ok('Intro abre la completada', await hasta(async () => (await ultima()) === U + '/dos'), await ultima());
  await limpia();
  await teclea('zorro r');
  await hasta(async () => (await filas())[0] === 'zorro r');
  await barra.press('#u', 'Enter');
  ok('Intro busca', await hasta(async () => /google\.[a-z.]+\/.*zorro(%20|\+)r/.test(await ultima())), await ultima());
  await va(U + '/');
  await limpia();
  await teclea('zorros');
  await dor(200);
  await R(() => {
    const v = [...R.V.ventanas][0];
    R.va = v.ir;
    v.ir = t => (R.ido = t);
  });
  await barra.press('#u', 'Control+Enter');
  ok(
    'Ctrl+Intro pone www y .com a lo escrito',
    await hasta(() => R(() => R.ido === 'www.zorros.com')),
    await R(() => R.ido),
  );
  await limpia();
  await teclea('zorr');
  await dor(300);
  await panel.locator('.sug > div').first().click();
  ok(
    'pulsar una fila',
    await hasta(() => R(() => R.ido === 'https://www.zorros.test/@madriguera/fotos')),
    await R(() => R.ido),
  );
});
