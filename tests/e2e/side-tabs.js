// Las pestañas a la izquierda: ponerlas y quitarlas, la columna, ordenarlas, sacarlas y dónde queda todo lo demás.
require('./harness')(async ({ R, a, ok, dor, hasta, barra, panel, tam, foto, mira, va, U, pag }) => {
  await tam(1200, 860);
  await R(({ Menu }) => {
    Menu.buildFromTemplate = t => {
      R.menu = t;
      return { popup() {} };
    };
  });
  const zona = (i = 0) => R((_, i) => [...R.V.ventanas].at(i).actual.vista.getBounds(), i),
    es = async (x, y, w, i) => {
      const z = await zona(i);
      return z.x === x && z.y === y && z.width === w;
    },
    orden = () => R(() => [...R.V.ventanas][0].pestanas.map(p => p.titulo).join()),
    ficha = t => barra.locator('.p').filter({ hasText: t }).first(),
    caja = s => barra.locator(s).first().boundingBox(),
    arrastra = async (de, x, y) => {
      const b = await de.boundingBox();
      await barra.mouse.move(b.x + 40, b.y + b.height / 2);
      await barra.mouse.down();
      await barra.mouse.move(b.x + 42, b.y + b.height / 2 + 8, { steps: 3 });
      await barra.mouse.move(x, y, { steps: 12 });
      await barra.mouse.up();
      await dor(300);
    };
  await va(U + '/dos');
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    for (const t of ['/icono', '/icono2', '/entrar']) v.nueva(u + t, { delante: false });
    const w = new R.V.Ventana();
    w.nueva(u + '/dos');
    const e = new R.V.Ventana({ emergente: true, ancho: 500, alto: 400 });
    e.nueva(u + '/dos');
    // Para ver si alguna se recarga.
    R.cargas = 0;
  }, U);
  await dor(1500);
  await R(() => {
    for (const v of R.V.ventanas)
      for (const p of v.pestanas) p.vista?.webContents.on('did-start-navigation', () => R.cargas++);
  });
  ok('de serie, arriba', await es(0, 84, 1200));

  // Se cambia desde Ajustes, en todas las ventanas.
  await R(() => {
    [...R.V.ventanas][1].abreInterna('ruster://ajustes/#aspecto');
  });
  const aj = await pag('ruster://ajustes');
  await aj.getByLabel('Posición de las pestañas').selectOption('izquierda');
  ok('se colocan al momento', await hasta(() => es(220, 44, 980)), await zona());
  ok(
    'en todas las ventanas',
    await hasta(async () => (await zona(1)).x === 220 && (await zona(1)).y === 44),
    await zona(1),
  );
  ok(
    'las emergentes no cambian',
    await hasta(async () => (await zona(2)).x === 0 && (await zona(2)).y === 84),
    await zona(2),
  );
  ok('sin recargar ninguna', (await R(() => R.cargas)) === 0);
  await R(() => R.cierra(...[...R.V.ventanas].slice(1)));
  await dor(500);
  const t = await caja('#tira'),
    p0 = await caja('.p'),
    n = await caja('#nav');
  ok('la columna, bajo la dirección', t.x === 0 && t.y === 44 && t.width === 220 && n.y === 0, [t, n]);
  ok('en vertical', (await ficha('Icono 2').boundingBox()).y > p0.y + 30 && p0.width > 190, p0);
  if (process.platform === 'linux') {
    const s = await caja('#semaforo');
    ok('los botones de la ventana, en la fila de la dirección', s.x < 20 && Math.abs(s.y + s.height / 2 - 22) <= 1, s);
  }
  ok(
    'queda por dónde mover la ventana',
    await barra.evaluate(() => {
      const c = document.querySelector('#caja').getBoundingClientRect(),
        e = document.elementFromPoint(c.right + 12, 22);
      return e.id === 'nav' && getComputedStyle(e).webkitAppRegion !== 'no-drag';
    }),
  );
  await mira('columna', barra);
  foto('columna');

  // Elegir, ordenar, menú, silenciar, cerrar.
  await ficha('Icono 2').click();
  ok('elegir', await hasta(() => R(() => [...R.V.ventanas][0].actual.titulo === 'Icono 2')));
  const o = await orden(),
    b = await ficha('Entrar').boundingBox();
  await arrastra(ficha('Dos'), 60, b.y + b.height / 2);
  ok('ordenar arrastrando', (await orden()) === 'Icono,Icono 2,Entrar,Dos', [o, await orden()]);
  const c0 = await ficha('Icono').boundingBox();
  await arrastra(ficha('Dos'), 60, c0.y + 4);
  ok('y hacia arriba', (await orden()).startsWith('Dos,Icono,'), await orden());
  await ficha('Icono 2').click({ button: 'right' });
  ok('el menú dice «de abajo»', await hasta(() => R(() => R.menu?.some(x => x.label === 'Cerrar las de abajo'))));
  await arrastra(ficha('Entrar'), 420, 300);
  ok(
    'sacarla a otra ventana',
    await hasta(() => R(() => [...R.V.ventanas].length === 2 && [...R.V.ventanas][1].actual?.titulo === 'Entrar')),
  );
  ok('que también las lleva a la izquierda', (await zona(1)).x === 220);
  await R(() => R.cierra([...R.V.ventanas][1]));
  await ficha('Icono 2').hover();
  await ficha('Icono 2').locator('.x').click();
  ok('cerrar', await hasta(async () => (await orden()) === 'Dos,Icono'), await orden());

  // El ancho.
  const borde = async x => {
    const q = await caja('#borde');
    await barra.mouse.move(q.x + 2, 500);
    await barra.mouse.down();
    await barra.mouse.move(x, 500, { steps: 8 });
    await barra.mouse.up();
    await dor(300);
  };
  await borde(300);
  const w = (await zona()).x;
  ok('se ensancha', Math.abs(w - 302) < 5 && (await caja('#tira')).width === w, w);
  ok('y se guarda', (await R(() => R.D.datos().anchoPestanas)) === w);
  await borde(700);
  ok('como mucho 400', (await zona()).x === 400, await zona());
  await borde(50);
  ok('y al menos 180', (await zona()).x === 180, await zona());
  await R(() => {
    for (const x of ['a', NaN, 9999, null]) [...R.V.ventanas][0].cambiaColumna({ ancho: x });
  });
  ok('uno que no vale no entra', (await R(() => R.D.datos().anchoPestanas)) === 180);
  await borde(219);

  // Contraída.
  await barra.click('#contrae');
  ok('se contrae', await hasta(() => es(48, 44, 1152)), await zona());
  ok(
    'solo iconos, también la activa',
    await barra.evaluate(() =>
      [...document.querySelectorAll('.p')].every(
        f =>
          !f.querySelector('span').offsetWidth &&
          !f.querySelector('.x').offsetWidth &&
          (f.querySelector('img').offsetWidth || f.querySelector('.dib').offsetWidth) === 16 &&
          f.title,
      ),
    ),
  );
  await mira('contraída', barra);
  foto('contraida');
  await barra.click('#contrae');
  ok('y vuelve', await hasta(async () => (await zona()).x > 200));
  await tam(560, 500);
  ok(
    'en una ventana estrecha se contrae sola',
    (await zona()).x === 48 && (await hasta(async () => !(await barra.locator('#contrae').isVisible()))),
  );
  await mira('estrecha', barra);
  foto('estrecha');
  await tam(380, 460);
  ok('en la más pequeña, cabe todo', (await zona()).width === 332, await zona());
  await mira('mínima', barra);
  foto('minima');
  await tam(1200, 860);
  ok('y se ensancha sola', (await zona()).x > 200);

  // Lo que va encima de la página.
  const X = (await zona()).x,
    arriba = () => R(() => [...R.V.ventanas][0].panel.getBounds());
  await barra.click('#menu');
  await dor(400);
  ok('el menú, bajo su botón', (await arriba()).y === 42, await arriba());
  foto('menu');
  await panel.press('body', 'Escape');
  await barra.click('#u');
  await barra.locator('#u').pressSequentially('dos', { delay: 20 });
  await dor(500);
  const sg = await arriba(),
    cj = await caja('#caja');
  ok('las sugerencias, bajo la dirección', sg.y === 42 && Math.abs(sg.x + 14 - cj.x) < 16, [sg, cj]);
  await barra.press('#u', 'Escape');
  await dor(400);
  await R(() => {
    [...R.V.ventanas][0].avisa('Un aviso');
  });
  await dor(300);
  const av = await arriba();
  ok('los avisos, centrados en la página', Math.abs(av.x + av.width / 2 - (X + (1200 - X) / 2)) < 3, av);
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.cierraPanel();
    v.actual.rota = true;
    v.colocaBanda();
  });
  ok(
    'la banda de web rota',
    await R(() => {
      const v = [...R.V.ventanas][0],
        z = v.zona(),
        b = v.banda.getBounds();
      return b.x === z.x && b.width === z.width;
    }),
  );
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.actual.rota = false;
    v.colocaBanda();
    v.panelClaude();
  });
  const [z, cl] = await R(() => {
    const v = [...R.V.ventanas][0];
    return [v.actual.vista.getBounds(), v.claude.getBounds()];
  });
  ok('el panel de Claude, al lado y sin montarse', cl.x === z.x + z.width && cl.x + cl.width === 1200, [z, cl]);
  await R(() => {
    [...R.V.ventanas][0].panelClaude();
  });

  // La barra de marcadores.
  await R((_, u) => {
    R.C.pon({ url: u, titulo: 'Dos', a: 'marcadores' });
  }, U + '/dos');
  ok(
    'con la de marcadores, más abajo',
    await hasta(async () => (await zona()).y === 78 && (await caja('#tira')).y === 78),
    await zona(),
  );
  foto('marcadores');

  // Un vídeo a pantalla completa.
  const pg = await va(U + '/');
  await pg.click('#full');
  ok(
    'a pantalla completa, toda la ventana',
    await hasta(async () => (await zona()).x === 0 && (await zona()).y === 0),
    await zona(),
  );
  await hasta(() => pg.evaluate(() => !!document.fullscreenElement));
  await dor(300);
  await pg.evaluate(() => document.exitFullscreen());
  ok(
    'y al salir vuelve la columna',
    await hasta(async () => (await zona()).x === X && (await zona()).y === 78),
    await zona(),
  );

  // Muchas.
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    for (let i = 0; i < 50; i++) v.nueva(u + '/dos', { delante: false });
  }, U);
  await dor(1500);
  const seVe = () =>
    barra.evaluate(() => {
      const r = document.querySelector('.p.si').getBoundingClientRect(),
        q = document.querySelector('#pestanas').getBoundingClientRect();
      return r.top >= q.top - 1 && r.bottom <= q.bottom + 1;
    });
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.elige(v.pestanas.at(-1));
  });
  ok('con 50, la activa se ve', await hasta(seVe));
  ok('y también «Nueva pestaña»', (await caja('#nueva')).y + 32 < 860 && (await caja('#contrae')).y + 32 <= 860);
  foto('muchas');
  await barra.mouse.move(80, 300);
  await barra.mouse.wheel(0, -9000);
  ok(
    'la rueda llega a la primera',
    await hasta(() => barra.evaluate(() => document.querySelector('#pestanas').scrollTop === 0)),
  );

  // Privada, y de vuelta arriba.
  await R(() => {
    R.V.privada();
  });
  await dor(1200);
  const pr = a.windows().findLast(p => !p.isClosed() && /toolbar\.html.*privada/.test(p.url()));
  ok('la privada lo dice', await pr.locator('#privada').isVisible());
  await mira('privada', pr);
  foto('privada');
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
  await R(() => {
    [...R.V.ventanas][0].abreInterna('ruster://ajustes/#aspecto');
  });
  await (await pag('ruster://ajustes')).getByLabel('Posición de las pestañas').selectOption('arriba');
  ok('y vuelven arriba', await hasta(() => es(0, 118, 1200)), await zona());
  ok(
    'con cada cosa en su sitio',
    await barra.evaluate(() => {
      const t = document.querySelector('#tira');
      return (
        t.firstElementChild.id === 'semaforo' &&
        t.lastElementChild.id === 'privada' &&
        t.offsetHeight === 40 &&
        t.offsetWidth === innerWidth
      );
    }),
  );
});
