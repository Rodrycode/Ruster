require('./harness')(async ({ R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, va, U, TAMS }) => {
  const P = ['inicio', 'historial', 'favoritos', 'descargas', 'claves', 'ajustes'],
    pasa = async (n, u) => {
      const p = await va(u);
      ok('abre ' + n, p);
      if (!p) return;
      await dor(350);
      for (const [w, h] of TAMS) {
        await tam(w, h);
        await mira(`${n} ${w}`, p);
        if (w !== 900) foto(`${n}-${w}`);
      }
      return p;
    };
  for (const k of P) await pasa(k + ' vacío', `ruster://${k}/`);
  // Con cosas dentro.
  await va(U + '/');
  await dor(300);
  await R(() => {
    const D = R.D.datos();
    R.C.anade(
      Array.from({ length: 24 }, (_, i) => ({
        titulo:
          'Marcador número ' +
          i +
          (i % 5 ? '' : ' con un título larguísimo que no cabe en ningún sitio por mucho que se intente'),
        url: 'https://web' + i + '.test/' + 'ruta/'.repeat(i),
      })),
    );
    D.permisos['https://uno.test|camara'] = true;
    D.permisos['https://dos.test|geolocation'] = false;
    D.sinEscudo.push('https://tres.test');
    D.sinClaves.push('https://cuatro.test');
    R.D.claves.guarda('https://banco.test', 'pepe', 'x');
  });
  let w = await pag(U);
  await w.click('#baja');
  await w.click('#lenta');
  await hasta(() => R(() => R.V.ventanas.size && require));
  await dor(600);
  for (const k of P) await pasa(k + ' lleno', `ruster://${k}/`);
  // Se llega a todas desde el lateral y con las teclas.
  await tam(1200, 860);
  let p = await va('ruster://ajustes/');
  for (const [t, k] of [
    ['Historial', 'historial'],
    ['Marcadores', 'favoritos'],
    ['Descargas', 'descargas'],
    ['Contraseñas', 'claves'],
    ['Ajustes', 'ajustes'],
  ]) {
    await p.click(`aside a:has-text("${t}")`);
    ok('lateral ' + t, await pag(`ruster://${k}/`));
    p = await pag(`ruster://${k}/`);
    await dor(200);
    ok('título ' + t, (await p.textContent('h1')) === t);
  }
  // Historial: buscar y quitar.
  p = await va('ruster://historial/');
  await dor(300);
  const n0 = await p.locator('section .f').count();
  ok('historial con visitas', n0 > 0);
  await p.fill('input[type=search]', 'zzzz');
  await dor(500);
  ok('búsqueda sin resultados', /No hay nada/.test(await p.innerText('main')));
  await p.fill('input[type=search]', '');
  await dor(500);
  await p.locator('text=Quitar').first().click();
  await dor(300);
  ok('quitar del historial', (await p.locator('section .f').count()) < n0);
  // Historial por fechas: visitas repartidas en un año.
  {
    const antes = await R(() => {
      const D = R.D.datos(),
        a = D.historial.length,
        h = new Date(),
        l = [];
      for (let i = 0; i < 1100; i++) {
        const t = +new Date(h.getFullYear(), h.getMonth(), h.getDate() - Math.floor(i / 3), 0, 0, 30 - (i % 3));
        l.push({ url: `https://dia${i}.test/`, titulo: 'Visita ' + i, t });
      }
      D.historial.unshift(...l.reverse());
      return a;
    });
    p = await va('ruster://historial/');
    await dor(500);
    const nm = async () => (await p.locator('.chs small').allInnerTexts()).map(x => +x.replace(/\D/g, '')),
      c = await nm(),
      h = new Date(),
      dm = h.getDate(),
      ds = ((h.getDay() + 6) % 7) + 1;
    ok(
      'historial: cuentas',
      c[0] === 3 + antes && c[1] === ds * 3 + antes && c[2] === dm * 3 + antes && c[3] === 1100 + antes,
      { c, antes },
    );
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira('historial por fechas ' + w, p);
      foto('historial-fechas-' + w);
    }
    await tam(1200, 860);
    for (const [i, t] of ['Hoy', 'Esta semana', 'Este mes', 'Todo'].entries()) {
      await p.click(`.chs button:has-text("${t}")`);
      await dor(300);
      ok(
        'historial ' + t,
        (await p.locator('section .f').count()) === Math.min(300, c[i]) &&
          (await p
            .locator('.chs [aria-pressed=true]')
            .innerText()
            .then(x => x.startsWith(t))),
      );
    }
    ok(
      'historial: días y meses',
      /Hoy, /.test(await p.innerText('main')) &&
        /Ayer, /.test(await p.innerText('main')) &&
        /de 2026/.test(await p.innerText('main')),
    );
    await p.click('button:has-text("Ver más")');
    await dor(400);
    ok('historial: ver más', (await p.locator('section .f').count()) === 900);
    const ap = p.locator('h2 a').first();
    await ap.click();
    ok('historial: pregunta antes de borrar', (await nm())[0] === c[0] && /¿Borrar el día/.test(await ap.innerText()));
    await ap.click();
    await dor(400);
    ok('historial: borra solo hoy', (await nm())[0] === 0 && (await nm())[3] === c[3] - c[0]);
    await p.locator('h2 a').last().click();
    await p.locator('h2 a').last().click();
    await dor(500);
    ok('historial: borrar un mes', (await nm())[3] < c[3] - c[0]);
  }
  // Marcadores: editar, subir y quitar.
  p = await va('ruster://favoritos/');
  await dor(300);
  await p.locator('text=Editar').first().click();
  await mira('marcadores editando', p);
  await p.locator('main input').first().fill('Cambiado');
  await p.click('button:has-text("Guardar"):not(:has-text("archivo"))');
  await dor(300);
  ok('editar marcador', (await R(() => R.C.marcadores()[0].titulo)) === 'Cambiado');
  await p.locator('text=Subir').nth(1).click();
  await dor(300);
  ok('subir marcador', (await R(() => R.C.marcadores()[1].titulo)) === 'Cambiado');
  await p.locator('.q:has-text("Quitar")').first().click();
  await dor(300);
  ok('quitar marcador', (await R(() => R.C.marcadores().length)) === 23);
  // Descargas.
  p = await va('ruster://descargas/');
  await dor(300);
  ok('descarga acabada', /archivo\.zip/.test(await p.innerText('main')));
  ok('descarga en marcha', (await p.locator('.de.va, .de.quieta').count()) === 1);
  await p.locator('.de.bien button:has-text("Carpeta")').first().click();
  await dor(200);
  ok('ver en la carpeta', (await R(() => R.fuera.length)) > 0);
  await p.locator('.de.va button[title=Cancelar], .de.quieta button[title=Cancelar]').first().click();
  await dor(500);
  ok('cancelar', /Cancelada/.test(await p.innerText('main')));
  // Contraseñas.
  p = await va('ruster://claves/');
  await dor(300);
  ok('contraseña en la lista', /banco\.test/.test(await p.innerText('main')));
  await p.click('.q:has-text("Copiar")');
  await dor(300);
  ok('copiar avisa', /Copiada/.test(await p.innerText('#av')));
  await p.click('.q:has-text("Borrar")');
  await dor(300);
  ok('borrar contraseña', !/banco\.test/.test(await p.innerText('main')));
  // Ajustes: el menú de secciones.
  p = await va('ruster://ajustes/');
  await dor(500);
  const S = [
      'General',
      'Aspecto',
      'Búsqueda y descargas',
      'Escudo',
      'Privacidad',
      'Acceso privado',
      'Conexión',
      'Traer mis cosas',
      'Acerca de',
    ],
    menu = p.locator('aside nav a'),
    abre = async t => {
      await menu.filter({ hasText: t }).click();
      await hasta(async () => (await p.locator('h2').first().innerText()) === t);
    },
    elegida = () => p.locator('aside nav [aria-current=page]').allInnerTexts();
  ok(
    'ajustes: están todas las secciones',
    (await menu.allInnerTexts()).join() === S.join(),
    await menu.allInnerTexts(),
  );
  ok('ajustes: se abre en la primera', (await elegida()).join() === 'General');
  // La flecha va dentro del relleno, y el texto elegido no llega a ella.
  const MONTADOS = () =>
    [...document.querySelectorAll('select')]
      .filter(x => x.offsetWidth)
      .filter(x => {
        const c = getComputedStyle(x),
          m = document.createElement('canvas').getContext('2d');
        m.font = c.font;
        const texto = m.measureText(x.selectedOptions[0]?.textContent || '').width,
          hueco = x.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight);
        return c.appearance !== 'none' || !/12px/.test(c.backgroundPosition) || texto > hueco + 1;
      })
      .map(x => x.getAttribute('aria-label') + ': ' + x.selectedOptions[0]?.textContent);
  let n = 0;
  for (const t of S) {
    await abre(t);
    ok('ajustes, sección ' + t, (await elegida()).join() === t && (await p.locator('main section').count()) > 0);
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira(`ajustes ${t} ${w}`, p);
      const montados = await p.evaluate(MONTADOS);
      ok(`desplegables ${t} ${w}`, !montados.length, montados);
      if (w !== 900) foto(`ajustes-${t}-${w}`);
    }
    await tam(1200, 860);
    for (let i = 0; i < (await p.locator('input.i').count()); i++) {
      const l = p.locator('input.i').nth(i),
        a = await l.isChecked();
      await l.click();
      ok('interruptor ' + n++, (await l.isChecked()) !== a);
      await l.click();
    }
  }
  await R(() => [...R.V.ventanas][0].atras());
  ok(
    'ajustes: atrás vuelve a la sección de antes',
    await hasta(async () => (await elegida()).join() === 'Traer mis cosas'),
  );
  p = await va('ruster://ajustes/#escudo');
  ok('ajustes: la dirección lleva a su sección', await hasta(async () => (await elegida()).join() === 'Escudo'));
  await p.locator('section:has-text("tres.test") .q').click();
  ok(
    'ajustes: quitar una excepción del escudo',
    await hasta(async () => !/tres\.test/.test(await p.innerText('main'))),
  );
  await abre('Conexión');
  const con = p.locator('section').filter({ hasText: 'Vale para todo Ruster' });
  for (const m of ['no', 'manual', 'auto', 'sistema']) {
    await con.locator('select').first().selectOption(m);
    await dor(120);
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira(`proxy ${m} ${w}`, p);
    }
    if (m === 'manual') {
      await tam(1200, 860);
      await con.scrollIntoViewIfNeeded();
      foto('proxy-manual');
    }
  }
  await tam(1200, 860);
  await abre('Aspecto');
  await hasta(async () => (await p.locator('section button img').count()) > 0);
  ok('iconos', (await p.locator('section button img').count()) === 11);
  await p.locator('section button:has(img)').nth(3).click();
  await dor(500);
  ok('cambiar icono', (await p.locator('[aria-pressed=true]').count()) === 1);
  await p.locator('section button:has(img)').first().click();
  await tam(1200, 860);
  for (const [t, s] of [
    ['Elegir…', 'Aspecto'],
    ['Cambiar…', 'Búsqueda y descargas'],
    ['Elegir…', 'Búsqueda y descargas'],
    ['Importar…', 'Traer mis cosas'],
    ['Instalar…', 'Traer mis cosas'],
  ]) {
    await abre(s);
    for (const b of await p.locator(`button:has-text("${t}")`).all()) {
      const n = await R(() => R.dialogos.length);
      await b.click();
      await dor(250);
      ok('abre su ventana ' + t, (await R(() => R.dialogos.length)) > n);
      p = await pag('ruster://ajustes/');
    }
  }
  await abre('General');
  await p.click('button:has-text("Saludar al pollo")');
  await dor(500);
  ok('saludar al pollo', (await panel.locator('.pollo.feliz').count()) === 1);
});
