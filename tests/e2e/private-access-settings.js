// Ajustes por web: categorías, orden, añadir, editar y quitar. Las de mayores no salen hasta que se piden.
require('./harness')(async ({ R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, va, U, TAMS }) => {
  let p = await va('ruster://ajustes/#acceso-privado');
  await dor(500);
  ok(
    'sin pedirlas, ni rastro de las de mayores',
    (await p.locator('.tor .f').count()) === 107 &&
      !/Pornograf|pornhub|bet365/i.test(await p.locator('.tor').innerText()),
  );
  // Tocar la lista sin verlas no las pierde.
  await p.locator('.tor .f').filter({ hasText: 'netflix.com' }).getByLabel('Cómo se abre').selectOption('tor');
  await dor(400);
  ok(
    'lo que no se ve sigue en la lista',
    await R(() => R.D.mayores().length === 148 && R.D.deLista('https://www.netflix.com/').modo === 'tor'),
  );
  await p.locator('.tor .f').filter({ hasText: 'netflix.com' }).getByLabel('Cómo se abre').selectOption('normal');
  await dor(400);
  await p.click('button:has-text("Mostrar")');
  await dor(400);
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('mayores ' + w, p);
  }
  await p.locator('.tor').scrollIntoViewIfNeeded();
  foto('mayores-560');
  {
    const g = p.locator('.tor'),
      n = () => g.locator('.f').count(),
      av = () => p.innerText('#av'),
      pie = p.locator('section').filter({ has: g }),
      nu = pie.locator('form').last(),
      n0 = await n(),
      fi = t => g.locator('.f').filter({ hasText: t }),
      ch = t => pie.locator('.chs button').filter({ hasText: t }),
      cat = u => R((_, u) => R.D.deLista(u)?.cat, u),
      gr = async () => (await g.locator('.gr b').allInnerTexts()).join('|');
    await tam(1200, 860);
    ok('mayores: una sola lista', n0 === 148 && (await g.count()) === 1, String(n0));
    ok('mayores: nada dice quién la añadió', !/Puesta por ti|Sin comprobar/.test(await pie.innerText()));
    const TODOS = await gr();
    ok(
      'categorías en grupos',
      /Apuestas\|Bancos y pagos/.test(TODOS) && /Pornografía/.test(TODOS) && /Televisión/.test(TODOS),
      TODOS,
    );
    ok(
      'las de fábrica, y Otras al final',
      (await nu.getByLabel('Categoría', { exact: true }).locator('option').allInnerTexts()).join('|') ===
        TODOS + '|Otras|Nueva categoría…',
    );
    ok(
      'el número, en la misma línea',
      await ch('Todas').evaluate(e => {
        const b = e.getBoundingClientRect(),
          r = e.querySelector('small').getBoundingClientRect();
        return b.height <= 36 && Math.abs((r.top + r.bottom) / 2 - (b.top + b.bottom) / 2) < 5;
      }),
    );
    ok(
      'botones con su número',
      /148/.test(await ch('Todas').innerText()) &&
        /9/.test(await ch('Pornografía').innerText()) &&
        /32/.test(await ch('Apuestas').innerText()),
    );
    await ch('Pornografía').click();
    await dor(300);
    ok('ver solo una', (await n()) === 9 && (await gr()) === 'Pornografía');
    ok('al añadir, propone esa', (await nu.getByLabel('Categoría', { exact: true }).inputValue()) === '=@adultos');
    await nu.locator('input').first().fill('aaa-mi-web.test/sala');
    await nu.locator('button').click();
    await dor(400);
    ok(
      'mayores: añadir',
      (await n()) === 10 && /^aaa-mi-web\.test\/sala/.test(await g.locator('.f').first().innerText()),
    );
    await ch('Todas').click();
    await dor(300);
    await nu.locator('input').first().fill('esto no vale');
    await nu.locator('button').click();
    await dor(400);
    ok('mayores: rechaza lo que no es web', (await n()) === n0 + 1 && /no es una dirección/.test(await av()));
    const c1 = fi('aaa-mi-web').getByLabel('Categoría de');
    await c1.selectOption('=@apuestas');
    await dor(400);
    ok('cambiar de categoría', (await cat('https://aaa-mi-web.test/sala')) === '@apuestas');
    await fi('aaa-mi-web').getByLabel('Categoría de').selectOption('+');
    let q = g.getByLabel('Nueva categoría');
    await q.fill('Vídeos míos');
    await q.press('Enter');
    await dor(400);
    ok(
      'categoría nueva',
      (await cat('https://aaa-mi-web.test/sala')) === 'Vídeos míos' &&
        /Vídeos míos/.test(await gr()) &&
        (await ch('Vídeos míos').count()) === 1,
    );
    await fi('onlyfans').getByLabel('Categoría de').selectOption('+');
    q = g.getByLabel('Nueva categoría');
    await q.fill('no');
    await q.press('Escape');
    await dor(200);
    ok(
      'Escape la deja igual',
      (await cat('https://onlyfans.com/')) === '@adultos' &&
        (await fi('onlyfans').getByLabel('Categoría de').inputValue()) === '=@adultos',
    );
    await fi('onlyfans').getByLabel('Categoría de').selectOption('+');
    q = g.getByLabel('Nueva categoría');
    await q.fill('VÍDEOS MÍOS');
    await q.press('Enter');
    await dor(400);
    ok('no se repite por las mayúsculas', (await cat('https://onlyfans.com/')) === 'Vídeos míos');
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira('categorías ' + w, p);
      await pie.evaluate(e => e.scrollIntoView());
      await dor(150);
      foto('categorias-' + w);
    }
    await tam(1200, 860);
    const ren = async (de, a) => {
      await g.locator('.gr').filter({ hasText: de }).locator('button').click();
      const i = g.getByLabel('Nombre de la categoría');
      await i.fill(a);
      await i.press('Enter');
      await dor(400);
    };
    await ren('Vídeos míos', 'Mis vídeos');
    ok('cambiar el nombre', (await cat('https://onlyfans.com/')) === 'Mis vídeos' && !/Vídeos míos/.test(await gr()));
    await ren('Mis vídeos', 'mis VÍDEOS');
    ok('también solo las mayúsculas', (await cat('https://onlyfans.com/')) === 'mis VÍDEOS');
    await ren('mis VÍDEOS', '');
    ok('en blanco no cambia', (await cat('https://onlyfans.com/')) === 'mis VÍDEOS');
    await ren('mis VÍDEOS', 'pornografía');
    ok('juntar dos', (await cat('https://onlyfans.com/')) === '@adultos' && (await gr()) === TODOS, await gr());
    await pie.getByLabel('Ordenar la lista').selectOption('nombre');
    await dor(400);
    const ns = await g.locator('.f p').allInnerTexts();
    ok(
      'mayores: por nombre',
      !(await g.locator('.gr').count()) && ns.join() === [...ns].sort((a, b) => a.localeCompare(b, 'es')).join(),
    );
    await pie.getByLabel('Ordenar la lista').selectOption('categoria');
    await dor(400);
    ok('mayores: por categoría', (await gr()) === TODOS);
    await ren('Apuestas', 'Azar');
    ok(
      'vacía, la de fábrica sigue para elegir',
      /(^|\|)Azar\|/.test(await gr()) &&
        (await nu.getByLabel('Categoría', { exact: true }).locator('option[value="=@apuestas"]').count()) === 1 &&
        !(await ch('Apuestas').count()),
    );
    await ren('Azar', 'Apuestas');
    await fi('aaa-mi-web').locator('.q:has-text("Editar")').click();
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira('mayores editando ' + w, p);
    }
    await g.getByLabel('Dirección de la web').fill('https://otra.test/');
    await g.locator('form').getByLabel('Categoría').selectOption('+');
    await g.getByLabel('Nueva categoría').fill('Zeta');
    await g.locator('button:has-text("Guardar")').click();
    await dor(400);
    ok('mayores: editar', (await cat('https://otra.test/')) === 'Zeta' && !/mi-web/.test(await g.innerText()));
    await tam(1200, 860);
    await g.locator('.q:has-text("Quitar")').first().click();
    await dor(400);
    ok('mayores: quitar una de serie', (await n()) === n0);
    p = await va('ruster://historial/');
    p = await va('ruster://ajustes/#acceso-privado');
    await dor(700);
    ok('mayores: se guarda', (await cat('https://otra.test/')) === 'Zeta');
    await p.click('button:has-text("Restaurar")');
    await p.click('button:has-text("¿Seguro")');
    await dor(400);
    ok('mayores: vuelve la original', await R(() => R.D.datos().listaMayores === null));
  }
  await p.click('button:has-text("Ocultar")');
});
