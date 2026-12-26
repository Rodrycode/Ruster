// La página de inicio: sus columnas, lo que se arrastra entre ellas, sus menús, el buscador y el aspecto.
require('./harness')(async ({ R, ok, dor, hasta, barra, tam, foto, mira, va, U, TAMS }) => {
  const X = n => `https://${n}.test/`;
  await tam(1360, 900);
  await R(() => {
    const h = R.D.datos().historial,
      t = Date.now() - 1e8;
    for (let i = 0; i < 700; i++)
      h.push({ url: `https://web${i}.test/ruta/`, titulo: `Visita ${i} con un título bastante largo`, t: t + i, n: 1 });
    h[5].n = 40;
    h[6].n = 30;
    R.C.anade(['a', 'b', 'c', 'd'].map(n => ({ url: `https://${n}.test/`, titulo: 'Marcador ' + n })));
  });
  let p = await va('ruster://inicio/');
  const col = n => p.locator('.col').filter({ has: p.locator(`.nom:text-is("${n}")`) }),
    urls = n =>
      col(n)
        .locator('.fila')
        .evaluateAll(l => l.map(e => e.dataset.url)),
    son = async (n, l) => (await urls(n)).join() === l.map(X).join(),
    fila = (n, i) => col(n).locator('.fila').nth(i),
    nombres = () => p.locator('.nom').allInnerTexts(),
    /// Clic derecho y, una a una, lo que se elige en el menú.
    elige = async (e, ...l) => {
      await e.click({ button: 'right' });
      for (const t of l) await p.locator('.menu button').filter({ hasText: t }).first().click();
      await dor(250);
    },
    arrastra = async (a, b, y = 0.5, teclas = []) => {
      const c = await b.boundingBox();
      for (const k of teclas) await p.keyboard.down(k);
      await a.dragTo(b, { targetPosition: { x: Math.min(60, c.width / 2), y: Math.max(1, c.height * y) } });
      for (const k of teclas) await p.keyboard.up(k);
      await dor(300);
    };
  ok('tres columnas', await hasta(async () => (await nombres()).join() === 'Historial,Más visitado,Marcadores'));
  ok('historial, lo último antes', /web699/.test((await urls('Historial'))[0]));
  ok('más visitado, por visitas', /web5\.test/.test((await urls('Más visitado'))[0]), (await urls('Más visitado'))[0]);
  ok('marcadores en su orden', await son('Marcadores', ['a', 'b', 'c', 'd']));

  // Cada columna se desplaza sola y la página no crece.
  const mide = () =>
    p.evaluate(() => ({
      pagina: document.documentElement.scrollHeight <= innerHeight && document.body.offsetHeight === innerHeight,
      altos: new Set([...document.querySelectorAll('.col')].map(e => e.offsetHeight)).size,
      y: [...document.querySelectorAll('.lista')].map(e => e.scrollTop),
      cab: [...document.querySelectorAll('.cab')].map(e => e.getBoundingClientRect().top),
    }));
  const m0 = await mide();
  ok('la página mide lo que la ventana, y las columnas lo mismo', m0.pagina && m0.altos === 1, m0);
  await col('Historial')
    .locator('.lista')
    .evaluate(e => (e.scrollTop = 900));
  await dor(200);
  const m1 = await mide();
  ok('se desplaza solo la suya, y su cabecera no se mueve', m1.y[0] > 0 && !m1.y[1] && m1.cab[0] === m0.cab[0], m1);
  for (let i = 0; i < 40 && (await urls('Historial')).length < 700; i++) {
    await col('Historial')
      .locator('.lista')
      .evaluate(e => (e.scrollTop = e.scrollHeight));
    await dor(120);
  }
  ok('al bajar sale el historial entero', (await urls('Historial')).length >= 700, (await urls('Historial')).length);

  // Crear, y arrastrar.
  await p.click('#nueva');
  await mira('cuadro de columna', p);
  foto('cuadro-columna');
  await p.fill('dialog input[type=text] >> nth=0', 'Trabajo');
  await p.click('dialog button[title=maletin]');
  await p.click('dialog .colores button >> nth=5');
  await p.click('dialog .pie .si');
  ok('crear una columna', await hasta(async () => (await nombres()).at(-1) === 'Trabajo'));
  const nH = (await urls('Más visitado')).length,
    antes = await R(() => JSON.stringify(R.D.datos().historial));
  await arrastra(fila('Más visitado', 0), col('Trabajo').locator('.lista'));
  ok(
    'de una automática se copia',
    (await urls('Trabajo')).length === 1 && (await urls('Más visitado')).length === nH,
    await urls('Trabajo'),
  );
  ok('y el historial no se toca', (await R(() => JSON.stringify(R.D.datos().historial))) === antes);
  await arrastra(fila('Marcadores', 3), fila('Marcadores', 0), 0.1);
  ok('ordenar dentro de una columna', await son('Marcadores', ['d', 'a', 'b', 'c']), await urls('Marcadores'));
  await arrastra(fila('Marcadores', 1), fila('Trabajo', 0), 0.1);
  await p.locator('.menu button').filter({ hasText: 'Mover a Trabajo' }).click();
  await dor(300);
  ok(
    'mover, y en su sitio',
    (await son('Marcadores', ['d', 'b', 'c'])) && (await urls('Trabajo'))[0] === X('a'),
    await urls('Trabajo'),
  );
  await arrastra(fila('Marcadores', 1), fila('Trabajo', 0), 0.9);
  await p.locator('.menu button').filter({ hasText: 'Añadir y dejarla' }).click();
  await dor(300);
  ok('añadir la deja en las dos', (await son('Marcadores', ['d', 'b', 'c'])) && (await urls('Trabajo'))[1] === X('b'));
  await arrastra(fila('Marcadores', 1), col('Trabajo').locator('.lista'), 0.9);
  await p.locator('.menu button').filter({ hasText: 'Añadir y dejarla' }).click();
  await dor(300);
  ok('sin repetirla', (await urls('Trabajo')).filter(u => u === X('b')).length === 1, await urls('Trabajo'));
  await arrastra(fila('Trabajo', 0), col('Historial').locator('.lista'));
  ok(
    'en una automática no se suelta nada',
    (await urls('Trabajo')).length === 3 && !(await p.locator('.menu').count()),
  );

  // Deshacer.
  await elige(fila('Trabajo', 0), 'Eliminar de esta columna');
  ok('eliminar solo de esa columna', (await urls('Trabajo')).length === 2);
  await p.click('#av button');
  ok('deshacer', await hasta(async () => (await urls('Trabajo')).length === 3));
  await elige(col('Trabajo').locator('.cab'), 'Vaciar');
  ok('vaciar', (await urls('Trabajo')).length === 0);
  await p.keyboard.press('Control+z');
  ok('deshacer con el teclado', await hasta(async () => (await urls('Trabajo')).length === 3));

  // El menú de una página.
  await elige(fila('Trabajo', 2), 'Fijar arriba');
  ok(
    'fijar',
    (await col('Trabajo').locator('.fila .fi').count()) === 1 && (await fila('Trabajo', 0).locator('.fi').count()),
  );
  await elige(fila('Marcadores', 0), 'Editar título');
  await p.fill('dialog input', 'Título mío');
  await p.keyboard.press('Enter');
  ok('editar el título', await hasta(async () => /Título mío/.test(await fila('Marcadores', 0).innerText())));
  await elige(fila('Marcadores', 0), 'Añadir a otra columna', 'Trabajo');
  ok('añadir desde el menú', (await urls('Trabajo')).includes(X('d')));
  ok('con el mismo título', /Título mío/.test(await col('Trabajo').innerText()));
  await elige(fila('Marcadores', 0), 'Mover a otra columna', 'Trabajo');
  ok('mover desde el menú', await son('Marcadores', ['b', 'c']));
  const primera = (await urls('Historial'))[0];
  await elige(fila('Historial', 0), 'Ocultar');
  ok(
    'ocultar no borra del historial',
    (await urls('Historial'))[0] !== primera &&
      (await R((_, u) => R.D.datos().historial.some(h => h.url === u), primera)),
  );
  await elige(col('Historial').locator('.cab'), 'Mostrar las ocultas');
  ok('volver a mostrarla', (await urls('Historial'))[0] === primera);

  // El menú de una columna.
  await elige(col('Marcadores').locator('.cab'), 'Añadir una página');
  await p.fill('dialog input >> nth=0', 'esto no vale');
  await p.keyboard.press('Enter');
  ok('una dirección que no vale lo dice', await hasta(async () => /no es una/.test(await p.innerText('.falla'))));
  await p.fill('dialog input >> nth=0', 'a.test');
  await p.keyboard.press('Enter');
  ok('añadir a mano', await hasta(() => son('Marcadores', ['b', 'c', 'a'])), await urls('Marcadores'));
  await elige(col('Marcadores').locator('.cab'), 'Ordenar', 'Alfabético');
  ok('por nombre', await son('Marcadores', ['a', 'b', 'c']));
  await elige(col('Marcadores').locator('.cab'), 'Ordenar', 'A mi manera');
  ok('y vuelve el orden de antes', await son('Marcadores', ['b', 'c', 'a']));
  await elige(col('Trabajo').locator('.cab'), 'Mover a la izquierda');
  ok('mover la columna', (await nombres()).join() === 'Historial,Más visitado,Trabajo,Marcadores');
  await arrastra(col('Marcadores').locator('.cab'), col('Historial').locator('.cab'));
  ok('arrastrar la columna', (await nombres())[0] === 'Marcadores', await nombres());
  const caja = await col('Historial').boundingBox();
  await p.mouse.move(caja.x + caja.width, caja.y + 200);
  await p.mouse.down();
  await p.mouse.move(caja.x + 420, caja.y + 200, { steps: 4 });
  await p.mouse.up();
  await dor(300);
  const anchos = () => p.locator('.col').evaluateAll(l => [...new Set(l.map(e => e.offsetWidth))]),
    a1 = await anchos();
  ok(
    'cambiar el ancho, solo el de esa',
    Math.abs((await col('Historial').boundingBox()).width - 420) < 6 && a1.length === 2 && a1.includes(292),
    a1,
  );
  const pinchaFondo = () => p.mouse.click(700, 760, { button: 'right' });
  await pinchaFondo();
  foto('menu-fondo');
  await p.locator('.menu button').filter({ hasText: 'Igualar el ancho' }).click();
  ok('e igualarlas', await hasta(async () => (await anchos()).join() === '292'), await anchos());
  await pinchaFondo();
  await p.locator('.menu button').filter({ hasText: 'Añadir columna' }).click();
  ok('botón derecho en el fondo: añadir columna', await p.locator('dialog h2:text-is("Nueva columna")').count());
  await p.locator('dialog button').filter({ hasText: 'Cancelar' }).click();
  ok(
    'cada columna, de un color',
    await p.evaluate(() => {
      const l = [...document.querySelectorAll('.col')].map(e => e.style.getPropertyValue('--k'));
      return new Set(l).size === l.length;
    }),
  );
  await col('Trabajo').locator('.cab').click({ button: 'right' });
  await dor(150);
  foto('menu-columna');
  await p.locator('.menu .colores button[title=Pizarra]').click();
  ok(
    'cambiarle el color desde su menú',
    await hasta(() => col('Trabajo').evaluate(e => e.style.getPropertyValue('--k') === '#93a1b5')),
  );
  await col('Más visitado').locator('.ic').click();
  await dor(300);
  ok('contraer', (await col('Más visitado').locator('.caja').boundingBox()).width < 60);
  await mira('inicio con una contraída', p);
  foto('contraida');
  await col('Más visitado').locator('.ic').click();
  await dor(300);

  // El buscador.
  await p.fill('#alto input', 'marcador');
  ok('buscar', await hasta(async () => (await p.locator('#res .fila').count()) >= 3));
  ok('dice en qué columnas está', /Trabajo/.test(await p.locator('#res .fila').first().innerText()));
  foto('buscador');
  await mira('buscador', p);
  await p.fill('#alto input', 'web123.test');
  ok(
    'busca también en el historial, por dirección',
    await hasta(
      async () => (await p.locator('#res .fila').count()) === 1 && /Historial/.test(await p.innerText('#res')),
    ),
  );
  await p.locator('#res .ib').click();
  await p.locator('.menu button').filter({ hasText: 'Columnas donde está' }).click();
  await p.locator('.menu button').filter({ hasText: 'Trabajo' }).click();
  ok('organizar desde el buscador', await hasta(async () => (await urls('Trabajo')).some(u => /web123/.test(u))));
  await p.keyboard.press('Escape');

  // Muchas páginas en una columna, en todos los tamaños.
  await R(() => {
    const id = R.C.crea({ nombre: 'Muchas' });
    for (let i = 0; i < 5; i++) R.C.crea({ nombre: 'Otra ' + i });
    const l = Array.from({ length: 3000 }, (_, i) => ({
      id: 'm' + i,
      url: `https://m${i}.test/`,
      titulo: 'Página ' + i,
    }));
    R.C.trae(
      JSON.stringify({
        ruster: 'columnas',
        paginas: l,
        columnas: [{ id, nombre: 'Muchas', paginas: l.map(p => ({ p: p.id })) }],
      }),
    );
  });
  ok('las nuevas salen solas', await hasta(async () => (await nombres()).includes('Muchas')));
  ok('de tres mil solo se ponen las primeras', (await urls('Muchas')).length === 100);
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('inicio con muchas ' + w, p);
    ok('la página sigue sin crecer ' + w, (await mide()).pagina);
    foto('muchas-' + w);
  }
  await tam(560, 460);
  ok(
    'estrecha: una columna cada vez',
    await p.evaluate(() => [...document.querySelectorAll('.col')].every(e => e.offsetWidth === innerWidth)),
  );
  await p.locator('#saltos button').filter({ hasText: 'Trabajo' }).click();
  ok('y botones para ir a cada una', await hasta(async () => Math.abs((await col('Trabajo').boundingBox()).x) < 3));
  await tam(1360, 900);

  // El aspecto.
  await p.click('#vista');
  await mira('cuadro del aspecto', p);
  foto('cuadro-aspecto');
  for (const [t, clase] of [
    ['Oscuro', true],
    ['Claro', false],
  ]) {
    await p.locator('dialog button').filter({ hasText: t }).click();
    ok('tema ' + t, (await p.evaluate(() => document.documentElement.classList.contains('oscuro'))) === clase);
    if (clase) foto('tema-oscuro');
  }
  await p.click('dialog .fondos button >> nth=1');
  ok(
    'fondo',
    await p.evaluate(
      () =>
        document.documentElement.dataset.fondo === 'oceano' &&
        /gradient/.test(getComputedStyle(document.body).backgroundImage),
    ),
  );
  const alto = () => fila('Marcadores', 0).evaluate(e => e.offsetHeight),
    a0 = await alto();
  await p.locator('dialog button').filter({ hasText: 'Amplia' }).click();
  ok('densidad', (await alto()) > a0);
  await p.locator('dialog button').filter({ hasText: 'Grande' }).click();
  await p.locator('dialog .pie .si').click();
  await p.reload();
  ok('se conserva al recargar', await hasta(async () => (await alto()) > a0 && (await nombres()).includes('Trabajo')));

  // Se actualiza al navegar, y se abre desde ella.
  await R((_, u) => {
    [...R.V.ventanas][0].nueva(u, { delante: false });
  }, U + '/icono');
  ok(
    'lo visitado en otra pestaña sale solo',
    await hasta(async () => /Icono/.test(await fila('Historial', 0).innerText())),
  );
  ok('con su icono', await hasta(async () => (await fila('Historial', 0).locator('img').count()) === 1));
  await fila('Historial', 0).locator('a').click();
  ok('abrir', await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, U + '/icono')));
});
