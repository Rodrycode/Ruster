// Marcadores sin nombre, los que se abren de incógnito o con Tor, y la estrella con el inicio tradicional.
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, tam, foto, mira, va, U }) => {
  await tam(1200, 860);
  // Con Tor no se sale a la red: solo se mira en qué clase de ventana cae cada uno.
  await R(({ Menu }) => {
    Menu.buildFromTemplate = t => {
      R.menu = t;
      return { popup: () => 0 };
    };
    R.V.Ventana.prototype.conTor = async () => {};
    R.clases = () =>
      [...R.V.ventanas].slice(1).map(v => (v.tor ? 'tor' : v.privada ? 'incognito' : 'normal') + v.pestanas.length);
    R.cierra = () => [...R.V.ventanas].slice(1).forEach(v => v.w.destroy());
    R.pon = (url, titulo, modo, soloIcono) => R.C.pon({ url, titulo, a: 'marcadores', antes: null, modo, soloIcono });
  });
  await R((_, u) => {
    R.pon(u + '/uno', 'Normal');
    R.pon(u + '/dos', 'Escondida', 'incognito');
    R.pon('http://tor.test/', 'Con cebolla', 'tor', true);
    R.D.datos().barra = true;
    R.V.todas();
    for (const v of R.V.ventanas) v.coloca();
  }, U);
  const cosas = () =>
      barra.evaluate(() =>
        [...document.querySelectorAll('#favoritos a')].map(a => [
          a.className,
          a.textContent.trim(),
          a.getAttribute('aria-label'),
        ]),
      ),
    clases = t => hasta(async () => (await R(() => R.clases().join())) === t),
    cierra = async () => {
      await R(() => R.cierra());
      await dor(200);
    },
    m = n => barra.locator('#favoritos a').nth(n);
  await hasta(async () => (await cosas()).length === 3);
  const c = await cosas();
  ok('sin nombre, solo el icono', /solo/.test(c[2][0]) && c[2][1].length <= 1, c);
  ok('y se sabe qué es', /^Con cebolla\. Se abre con Tor$/.test(c[2][2]), c[2]);
  ok('los demás, con su nombre', /Normal$/.test(c[0][1]) && /Escondida$/.test(c[1][1]), c);
  await mira('barra', barra);
  foto('barra');

  // Desde una ventana normal.
  await va(U + '/');
  await m(0).click();
  ok(
    'normal: aquí mismo',
    (await hasta(() => R((_, u) => [...R.V.ventanas][0].actual.url === u, U + '/uno'))) && (await clases('')),
  );
  await m(1).click();
  ok('de incógnito: a la suya', await clases('incognito1'));
  await cierra();
  await m(1).click({ modifiers: ['Control'] });
  ok('también con Ctrl', await clases('incognito1'));
  await cierra();
  await m(2).click({ button: 'middle' });
  ok('con Tor, con el botón central', await clases('tor1'));
  await cierra();
  await m(2).focus();
  await barra.keyboard.press('Enter');
  ok('y con Intro', await clases('tor1'));
  await cierra();
  await R(() => [...R.V.ventanas][0].listaDe(R.C.marcadores())[2].click(null, null, {}));
  ok('y desde una carpeta o »', await clases('tor1'));
  await cierra();
  await R(() => [...R.V.ventanas][0].abreTodos(R.C.marcadores(), 'aqui'));
  ok('todos: una ventana por clase', await clases('incognito1,tor1'), await R(() => R.clases().join()));
  await cierra();
  await R(() => [...R.V.ventanas][0].abreTodos(R.C.marcadores(), 'privada'));
  ok('todos en privada: el de Tor no baja', await clases('incognito2,tor1'), await R(() => R.clases().join()));
  await cierra();

  // La tabla entera, por si acaso.
  const tabla = await R((_, u) => {
    const v = [...R.V.ventanas][0];
    return ['', 'incognito', 'tor']
      .map(base => ['', 'incognito', 'tor'].map(modo => v.claseDe(u, modo, base) || 'normal').join())
      .join('|');
  }, U);
  ok('de Tor nunca se baja', tabla === 'normal,incognito,tor|incognito,incognito,tor|tor,tor,tor', tabla);
  ok(
    'escribir su dirección no cambia nada',
    await R(() => {
      const v = [...R.V.ventanas][0];
      v.ir('http://tor.test/');
      return R.clases().length === 0;
    }),
  );
  const pide = await R(async ({ session }) => {
    const s = session.defaultSession,
      f = s.fetch,
      l = [];
    s.fetch = async u => (l.push(String(u)), Promise.reject(Error('no')));
    R.pon('http://otra-tor.test/', 'Otra', 'tor');
    R.pon('http://clara.test/', 'Clara');
    await R.V.traeIconos(true);
    s.fetch = f;
    return l.join();
  }).catch(e => String(e));
  ok('a la de Tor no se le pide el icono', /clara\.test/.test(pide) && !/tor\.test/.test(pide), pide);

  // El cuadro.
  await m(2).click({ button: 'right' });
  await hasta(() => R(() => R.menu?.some(x => x.label === 'Editar…')));
  await R(() => R.menu.find(x => x.label === 'Editar…').click());
  await hasta(async () => (await panel.locator('.mar').count()) === 1);
  await dor(300);
  const n = panel.locator('.mar input').first();
  ok(
    'al editarlo, vacío y con su nombre de fondo',
    (await n.inputValue()) === '' && (await n.getAttribute('placeholder')) === 'Con cebolla',
  );
  ok('y con cómo se abre', (await panel.locator('.mar select').last().inputValue()) === 'tor');
  await mira('cuadro', panel);
  foto('cuadro');
  await panel.locator('.mar select').last().selectOption('');
  await panel.locator('.mar .si').click();
  ok('se cambia', await hasta(async () => (await R(() => R.C.modoDe('http://tor.test/'))) === ''));
  ok('sin perder el nombre', await R(() => R.C.marcadores().some(x => x.titulo === 'Con cebolla' && x.soloIcono)));

  // La estrella.
  const llena = () => barra.evaluate(() => document.getElementById('estrella').classList.contains('si')),
    tipo = () => R(() => [...R.V.ventanas][0].abierto?.tipo || '');
  await R((_, u) => {
    const id = R.C.crea({ nombre: 'Lecturas' });
    R.C.pon({ url: u + '/tres', titulo: 'Tres', a: id });
  }, U);
  await va(U + '/tres');
  ok('avanzado: en cualquier columna, llena', await hasta(llena));
  await R(() => {
    R.D.datos().tipoInicio = 'tradicional';
    R.V.todas();
  });
  ok('tradicional: solo si está en Marcadores', await hasta(async () => !(await llena())));
  await barra.click('#estrella');
  ok(
    'se guarda al pulsar',
    (await hasta(llena)) && (await R((_, u) => R.C.donde(u).includes('marcadores'), U + '/tres')),
  );
  await hasta(async () => (await tipo()) === 'marcador');
  await dor(300);
  ok(
    'y sale su cuadro',
    /Guardado en Marcadores/.test(await panel.innerText('.mar')) && !/columna/i.test(await panel.innerText('.mar')),
  );
  await mira('estrella', panel);
  foto('estrella');
  await panel.getByText('Quitar', { exact: true }).click();
  ok('se puede quitar', await hasta(async () => !(await llena())));
  ok('sin tocar la otra columna', await R((_, u) => R.C.donde(u).length === 1, U + '/tres'));
});
