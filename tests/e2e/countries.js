// Navegar desde otro país: la lista se comprueba, se ordena y quita los que no responden. Tor es de mentira: contesta lo que toca.
require('./harness')(async ({ R, ok, dor, hasta, va, mira, tam, foto, TAMS }) => {
  await R(() => {
    const r = process.mainModule.require,
      O = r(process.env.APP + '/network/countries.js'),
      T = r(process.env.APP + '/network/tor.js');
    T.listo = async () => {};
    R.O = O;
    R.T = T;
    R.va = { nl: 900, de: 300, ch: 500, fr: 700 };
    R.parados = 0;
    O.mandos.arranca = async () => {
      let c = '';
      return { socks: 1, elige: async x => ((c = x), true), para: () => R.parados++, cual: () => c };
    };
    O.mandos.pide = async (_, u) => {
      await new Promise(s => setTimeout(s, 25));
      return R.va[u.slice(0, 2)] || null;
    };
  });
  const p = await va('ruster://ajustes/#seguridad'),
    comprueba = async () => {
      await p.click('button:has-text("Comprobar")');
      await dor(200);
      await hasta(() => R(() => !R.O.estado().comprobando));
      await dor(1200);
    },
    lista = () => p.locator('.f:has(button:has-text("Abrir")) p').allInnerTexts();
  await dor(400);
  ok('no comprueba nada sin pedirlo', (await R(() => R.parados)) === 0 && !(await lista()).length);
  await comprueba();
  ok(
    'ordenada, y sin los que no responden',
    (await lista()).join('|') === 'Alemania|Suiza|Francia|Países Bajos',
    await lista(),
  );
  ok('su Tor se apaga al acabar', (await R(() => R.parados)) === 1);
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('seguridad ' + w, p);
    foto('seguridad-' + w);
  }
  await R(() => {
    delete R.va.de;
    for (const c of Object.keys(R.O.PAISES)) if (c !== 'de') R.va[c] ||= 1000;
  });
  await comprueba();
  const l = await lista();
  ok('el que deja de responder desaparece', l.length === 10 && !l.join().includes('Alemania'), l);
  ok('se guardan todos los que responden', (await R(() => R.O.estado().lista.length)) === 19);
  const mas = p.getByRole('button', { name: 'Ver más' });
  await mas.click();
  ok('«Ver más» enseña otros', await hasta(async () => (await lista()).length === 19), await lista());
  await mas.click();
  ok(
    'y cuando se acaban, prueba diez más',
    (await hasta(async () => (await lista()).length === 29, 9000)) && (await R(() => R.O.estado().quedan)) === 20,
    await lista(),
  );
  const mio = () => p.locator('[aria-label="Desde dónde navegas"] p').allInnerTexts();
  await p.getByLabel('Poner en favoritos Suiza').click();
  await p.getByLabel('Poner en favoritos Hungría').click();
  ok(
    'los que llevan estrella pasan arriba',
    (await hasta(async () => (await mio()).join() === 'Mi conexión normal,Suiza,Hungría')) &&
      (await lista()).filter(x => x === 'Suiza').length === 1,
    await mio(),
  );
  ok('y se recuerdan', (await R(() => R.D.datos().vpnFavoritos.join())) === 'ch,hu');
  await tam(900, 640);
  await mira('favoritos', p);
  foto('favoritos');
  await p.getByLabel('Quitar de favoritos Hungría').click();
  ok('sin estrella, vuelve abajo', await hasta(async () => (await mio()).join() === 'Mi conexión normal,Suiza'));
  await p.getByLabel('Abrir ventana desde Suiza').click();
  ok(
    'abre una ventana con Tor desde ese país',
    (await hasta(() => R(() => R.V.ventanas.size === 2 && [...R.V.ventanas].at(-1).tor))) &&
      (await R(() => R.T.pais())) === 'ch',
  );
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
  await dor(400);
  ok('al cerrar la última, sin país', (await R(() => R.T.pais())) === '');
  await R(() => (R.va = {}));
  await comprueba();
  ok('si no responde ninguno, lo dice', /No ha respondido ninguno/.test(await p.innerText('main')));
  ok('y se queda la lista de antes', (await R(() => R.O.estado().lista.length)) === 29);
});
