// Las extensiones: añadirlas, la barra, su ventanita, quitarlas, y que no puedan entrar en las páginas de Ruster. Con una propia, sin la tienda.
const path = require('path'),
  fs = require('fs'),
  DIR = path.join(__dirname, 'extension');
require('./harness')(async ({ R, a, ok, dor, hasta, barra, panel, tam, foto, mira, va, U, pag }) => {
  await tam(1200, 860);
  await R(({ Menu, dialog, session }, d) => {
    R.Z = process.mainModule.require(process.env.APP + '/extensions/extensions.js');
    Menu.buildFromTemplate = t => {
      R.menu = t;
      return { popup() {} };
    };
    dialog.showOpenDialog = async () => ({ filePaths: [d] });
    dialog.showMessageBox = async (_, o) => {
      R.dialogos.push(o.message);
      return { response: 0 };
    };
    R.ses = session.defaultSession;
  }, DIR);
  const tipo = t => hasta(() => R((_, t) => [...R.V.ventanas][0].enPanel?.tipo === t, t)),
    marca = p => p.evaluate(() => document.documentElement.dataset.extension || '');
  await va(U + '/dos');
  ok('sin ninguna, no hay botón', !(await barra.locator('#puzle').count()));

  // El menú, con el ratón y con el teclado.
  await barra.click('#menu');
  await tipo('menu');
  await panel.getByRole('button', { name: 'Extensiones', exact: true }).click();
  ok('se despliega', await panel.getByRole('button', { name: 'Ir a la Web Store' }).isVisible());
  await dor(200);
  foto('menu');
  await mira('menú', panel);
  await panel.getByRole('button', { name: 'Extensiones', exact: true }).focus();
  await panel.press('body', 'ArrowLeft');
  await panel.getByRole('button', { name: 'Extensiones', exact: true }).click();
  ok('y se recoge', !(await panel.getByRole('button', { name: 'Ir a la Web Store' }).isVisible()));
  await panel.getByRole('button', { name: 'Extensiones', exact: true }).press('ArrowRight');
  ok('con la flecha entra', await panel.evaluate(() => document.activeElement.textContent === 'Gestionar extensiones'));
  await panel.press('body', 'Enter');
  const g = await pag('ruster://extensiones');
  ok('Gestionar abre su página', !!g);
  await dor(300);
  ok('dice que no hay', /No hay ninguna/.test(await g.innerText('main')));
  await mira('página vacía', g);

  // Añadir: primero, qué podrá hacer.
  const pide = async () => {
    await g.getByRole('button', { name: 'Elegir…' }).click();
    return tipo('extension');
  };
  ok('antes de añadir pregunta', await pide());
  await dor(300);
  const q = await panel.innerText('#c');
  ok('dice qué podrá hacer', /todas las webs, contraseñas incluidas/.test(q) && /cookies/.test(q), q);
  ok('y qué no funcionará', /no le funcionará:.*escudo.*el historial/.test(q), q);
  await mira('pregunta', panel);
  foto('pregunta');
  await panel.getByRole('button', { name: 'Cancelar' }).click();
  await dor(400);
  ok('al cancelar no se añade', (await R(() => R.Z.lista().length)) === 0);
  await pide();
  await panel.getByRole('button', { name: 'Añadir extensión' }).click();
  ok('se añade', await hasta(() => R(() => R.Z.lista().length === 1 && !!R.Z.cargada(R.Z.lista()[0].id))));
  const id = await R(() => R.Z.lista()[0].id);
  await dor(600);
  ok('sale en su página', /De prueba[^]*Versión 1.2/.test(await g.innerText('main')));
  await g.getByRole('button', { name: 'Detalles' }).click();
  await mira('página', g);
  foto('pagina');

  // Actúa en las webs, y no en las de Ruster.
  const p = await va(U + '/');
  // «va» usa la pestaña de Extensiones: se abre otra de Ruster para mirar.
  ok('actúa en una web, sin reiniciar', await hasta(async () => (await marca(p)) === 'si'));
  const claves = await (async () => {
    await R(() => {
      [...R.V.ventanas][0].nueva('ruster://claves/', { delante: false });
    });
    ok('una de fondo no se pone delante', await R(() => [...R.V.ventanas][0].actual.url.startsWith('http')));
    return pag('ruster://claves');
  })();
  await dor(500);
  ok('en las de Ruster no entra', (await marca(claves)) === '');

  // La barra.
  ok('sale el puzle', await barra.locator('#puzle').isVisible());
  ok('sin fijar, solo el puzle', !(await barra.locator('.ext').count()));
  await barra.click('#puzle');
  await tipo('extensiones');
  await dor(200);
  const lb = await R(() => [...R.V.ventanas][0].panel.getBounds()),
    pz = await barra.locator('#puzle').boundingBox();
  ok('la lista, bajo el puzle', Math.abs(lb.x + lb.width - 14 - (pz.x + pz.width)) < 6, [lb, pz]);
  await mira('lista', panel);
  foto('lista');
  await panel.getByRole('button', { name: 'Dejar en la barra De prueba' }).click();
  ok('la chincheta la fija', await hasta(() => barra.locator('.ext').isVisible()));
  ok(
    'la lista sigue abierta y lo dice',
    await panel.getByRole('button', { name: 'Quitar de la barra De prueba' }).isVisible(),
  );
  await panel.press('body', 'Escape');
  ok('y su icono', await barra.locator('.ext img').evaluate(e => e.naturalWidth === 32));

  // La ventanita.
  await barra.click('.ext');
  const vt = await pag(`chrome-extension://${id}/popup.html`);
  ok('se abre su ventanita', !!vt && (await vt.innerText('#t')) === 'Ventanita');
  // Con Playwright no llega el aviso de cuánto ocupa: el de verdad se prueba en extensions-background.
  await R(() =>
    [...R.V.ventanas][0].burbuja.vista.webContents.emit('preferred-size-changed', {}, { width: 264, height: 154 }),
  );
  const b = await hasta(() =>
      R(() => {
        const v = [...R.V.ventanas][0].burbuja?.vista;
        return v?.getBounds().width > 40 && v.getBounds();
      }),
    ),
    bt = await barra.locator('.ext').boundingBox();
  ok('bajo su icono', b && b.y >= 80 && b.y < 90 && Math.abs(b.x + b.width - bt.x - bt.width) < 3, [b, bt]);
  ok('de su tamaño', b.width >= 240 && b.width < 300 && b.height >= 130 && b.height < 190, b);
  foto('ventanita');
  // Su proceso de fondo se prueba en extensions-background.
  await vt.evaluate(
    "chrome.action.setBadgeText({ text: '7' }); chrome.action.setBadgeBackgroundColor({ color: '#c00000' }); chrome.contextMenus.create({ id: 'm', title: 'Marca de la extensión', contexts: ['page'] })",
  );
  ok('su número', await hasta(async () => (await barra.locator('.ext b').innerText()) === '7'));
  ok(
    'y su color',
    (await barra.locator('.ext b').evaluate(e => getComputedStyle(e).backgroundColor)) === 'rgb(192, 0, 0)',
  );
  const otra = await R(() => [...R.V.ventanas][0].wc.id),
    r = await vt.evaluate(o => window.intenta(o), otra);
  ok(
    'de las páginas de Ruster no ve nada',
    Array.isArray(r.pestanas) && !/ruster:|Contraseñas/.test(r.pestanas.join()),
    r.pestanas,
  );
  ok('pero sí de las webs', r.pestanas.join().includes(U), r.pestanas);
  ok('no puede leerlas', /^no:/.test(r.lee), r.lee);
  ok('ni en un marco', !r.marco || /^no:/.test(r.marco), r.marco);
  ok('ni abrirlas', /^no:/.test(r.abre) || r.abre === false, r.abre);
  ok('ni archivos del equipo', /^no:/.test(r.archivo) || r.archivo === false, r.archivo);
  ok(
    'ni llevar una pestaña a ellas',
    !(await R(() => [...R.V.ventanas][0].wc.getURL())).startsWith('ruster:'),
    r.lleva,
  );
  ok('ni hablar con programas', /^no/.test(r.programa), r.programa);
  ok('solo las pestañas que había', (await R(() => [...R.V.ventanas][0].pestanas.length)) <= 3);
  await R(() => R.ses.cookies.set({ url: 'https://banco.test/', name: 's', value: 'x' }));
  await R((_, u) => R.ses.cookies.set({ url: u, name: 'l', value: 'x' }), U);
  const k = await vt.evaluate('chrome.cookies.getAll({}).then(l => l.map(c => c.domain))').catch(e => String(e));
  ok('solo ve las cookies de sus webs', Array.isArray(k) && k.includes('localhost') && !k.includes('banco.test'), k);
  await R(() => {
    [...R.V.ventanas][0].wc.focus();
  });
  ok('al salir se cierra', await hasta(() => R(() => ![...R.V.ventanas][0].burbuja)));

  // Los menús.
  await p.click('h1', { button: 'right' });
  ok(
    'lo suyo, en el menú de la página',
    await hasta(() => R(() => R.menu?.some(x => x.label === 'Marca de la extensión' || x.label === 'De prueba'))),
    await R(() => R.menu?.map(x => x.label)),
  );
  await barra.click('.ext', { button: 'right' });
  ok('y el de su icono', await hasta(() => R(() => R.menu?.some(x => x.label === 'Quitar de Ruster…'))));
  await R(() => {
    R.menu.find(x => x.label === 'Opciones').click();
  });
  ok('sus opciones', !!(await pag(`chrome-extension://${id}/options.html`)));

  // Otra ventana, y una estrecha.
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.lleva(v.actual, new R.V.Ventana());
  });
  await dor(700);
  ok(
    'al mover una pestaña no se pierde',
    await R(() => [...R.V.ventanas].length === 2 && [...R.V.ventanas][1].pestanas.length === 1),
  );
  await R(() => R.cierra([...R.V.ventanas][1]));
  await tam(600, 600);
  ok(
    'estrecha: la fijada, solo en la lista',
    !(await barra.locator('.ext').isVisible()) && (await barra.locator('#puzle').isVisible()),
  );
  await mira('estrecha', barra);
  await barra.click('#puzle');
  await tipo('extensiones');
  await panel.click('.ex .abre');
  await hasta(() => R(() => !![...R.V.ventanas][0].burbuja));
  await R(() =>
    [...R.V.ventanas][0].burbuja.vista.webContents.emit('preferred-size-changed', {}, { width: 264, height: 154 }),
  );
  const c = await hasta(() =>
    R(() => {
      const v = [...R.V.ventanas][0].burbuja?.vista;
      return v?.getBounds().width > 40 && v.getBounds();
    }),
  );
  ok('y desde la lista se abre, sin salirse', c && c.x >= 0 && c.x + c.width <= 600, c);
  foto('estrecha');
  await R(() => {
    [...R.V.ventanas][0].cierraBurbuja();
  });
  await tam(1200, 860);

  // Incógnito.
  await R(() => {
    R.V.privada();
  });
  await dor(1200);
  const pr = a.windows().findLast(x => !x.isClosed() && /toolbar\.html.*privada/.test(x.url()));
  ok('en incógnito no hay', !(await pr.locator('#puzle').count()));
  await pr.click('#menu');
  await dor(400);
  ok(
    'y el menú lo dice',
    await R(() => [...R.V.ventanas].at(-1).menu.some(x => /Extensiones \(no en incógnito\)/.test(x.texto) && x.no)),
  );
  await R(() => R.cierra([...R.V.ventanas].at(-1)));

  // Encender, apagar, volver a abrir y quitar.
  await R(() => {
    [...R.V.ventanas][0].abreInterna('ruster://extensiones/');
  });
  const h = await pag('ruster://extensiones');
  await h.getByLabel('Usar De prueba').uncheck();
  ok('al apagarla se va de la barra', await hasta(async () => !(await barra.locator('#puzle').count())));
  ok('y deja de actuar', await R((_, i) => !R.Z.cargada(i), id));
  await h.getByLabel('Usar De prueba').check();
  ok('y vuelve, fijada como estaba', await hasta(() => barra.locator('.ext').isVisible()));
  const dt = await R(() => {
    R.D.ya();
    return R.D.datos().extensiones.map(({ activa, fijada, carpeta }) => [activa, fijada, carpeta]);
  });
  ok('se guarda para la próxima vez', dt.length === 1 && dt[0][0] && dt[0][1] && dt[0][2] === DIR, dt);
  await h.getByRole('button', { name: 'Detalles' }).click();
  await h.getByRole('button', { name: 'Quitar de Ruster…' }).click();
  ok('quitarla', await hasta(() => R(() => !R.Z.lista().length)));
  ok('pregunta antes', await R(() => R.dialogos.some(x => /¿Quitar «De prueba»/.test(x))));
  ok('y no borra una carpeta ajena', fs.existsSync(DIR + '/manifest.json'));
  ok('sin botón otra vez', await hasta(async () => !(await barra.locator('#puzle').count())));
  // Una que falla no molesta.
  await R(() => {
    R.D.datos().extensiones = [{ id: 'a'.repeat(32), version: '1.0', nombre: 'Rota', activa: false, permisos: [] }];
    return R.Z.activa('a'.repeat(32), true);
  });
  await R(() => {
    [...R.V.ventanas][0].wc.reload();
  });
  await dor(500);
  ok('una rota se dice y ya está', /No se ha podido abrir/.test(await h.innerText('main')));
});
