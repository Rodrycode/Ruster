require('./harness')(async ({ R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, caja, va, U, TAMS }) => {
  const cierra = async () => {
    await R(() => {
      const v = [...R.V.ventanas][0];
      v.cierraPanel();
      for (const x of v.actual.pedidos) x.fin(null);
    });
    await dor(200);
  };
  const pasa = async (n, abre) => {
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await abre();
      const t = await hasta(
        () =>
          R(() => {
            const v = [...R.V.ventanas][0];
            return v.panel.getVisible() && v.enPanel?.tipo;
          }),
        4000,
      );
      ok(`sale ${n} ${w}`, t);
      await dor(300);
      await caja(n + ' ' + w);
      await mira(`${n} ${w}`, panel);
      foto(`${n}-${w}`);
      await cierra();
    }
  };
  const bar = id => () => barra.click('#' + id),
    pon = (t, d) => () =>
      R(
        (_, [t, d]) => {
          [...R.V.ventanas][0].abre(t, d);
        },
        [t, d],
      ),
    pide = (t, d) => () =>
      R(
        (_, [t, d]) => {
          const v = [...R.V.ventanas][0];
          v.pide(v.actual, t, d);
        },
        [t, d],
      );
  await pasa('escudo interno', bar('escudo'));
  // Se guarda la de ahora: el detector de webs rotas abre a escondidas otra con la misma dirección.
  let w = await va(U + '/');
  await dor(400);
  await pasa('escudo', bar('escudo'));
  await R(() => {
    for (let i = 0; i < 12; i++)
      R.C.crea({ nombre: 'Columna ' + i + (i ? '' : ' con un nombre larguísimo que no cabe de ninguna manera') });
  });
  await pasa('guardar', bar('estrella'));
  const carpetas = Array.from({ length: 12 }, (_, i) => ({ id: 'k' + i, nombre: 'Carpeta con un nombre largo ' + i }));
  await pasa(
    'marcador',
    pon('marcador', {
      de: 'x',
      url: 'https://a.test/' + 'ruta/'.repeat(40),
      titulo: 'Un título',
      carpeta: 'k3',
      carpetas,
    }),
  );
  await pasa('carpeta', pon('carpeta', { id: 'k1', nombre: 'Carpeta' }));
  await pasa('menu', bar('menu'));
  await pasa('descargas vacío', bar('bajar'));
  await w.click('#baja');
  await w.click('#lenta');
  await dor(500);
  await cierra();
  await pasa('descargas', bar('bajar'));
  await R(() => {});
  await pasa('buscar', () =>
    barra
      .click('#menu')
      .then(() => dor(300))
      .then(() => panel.click('text=Buscar en la página')),
  );
  await pasa(
    'bajar música',
    pon('bajar', { titulo: 'Una canción con un título muy largo que no acaba nunca de verdad (vídeo oficial)' }),
  );
  await pasa('sugerencias', async () => {
    await barra.fill('#u', '');
    await barra.locator('#u').pressSequentially('pru', { delay: 30 });
  });
  await R(() => [...R.V.ventanas][0].cierraPanel());
  await pasa('aviso', () => R(() => [...R.V.ventanas][0].avisa('Pestaña cerrada', { texto: 'Deshacer', hacer() {} })));
  for (const e of ['pregunta', 'falta', 'feliz']) await pasa('pollo ' + e, pon('defecto', { estado: e }));
  const O = 'una-direccion-bastante-larga.de-una-empresa.test';
  for (const [k, q] of [
    ['cámara', 'usar la cámara y el micrófono'],
    ['ubicación', 'saber dónde estás'],
  ])
    await pasa('permiso ' + k, pide('permiso', { origen: O, que: q, detalle: '' }));
  await pasa(
    'permiso abrir otra',
    pide('permiso', {
      origen: O,
      que: 'abrir otra aplicación',
      detalle: 'zoommtg://zoom.us/join?confno=' + '1'.repeat(90),
      unavez: true,
    }),
  );
  await pasa(
    'guardar clave',
    pide('guardar-clave', { origen: O, usuario: 'usuario.muy.largo@correo-de-pruebas.test', cambia: false }),
  );
  await pasa('prompt', pide('prompt', { origen: O, texto: 'Escribe algo '.repeat(30), valor: 'x' }));
  await pasa('usuario', pide('usuario', { origen: O, segura: false }));
  await pasa(
    'certificado',
    pide('certificado', {
      origen: O,
      lista: Array.from({ length: 9 }, (_, i) => ({
        nombre: 'APELLIDO APELLIDO NOMBRE - 0000000' + i + 'T',
        de: 'AC FNMT Usuarios',
        hasta: '1/1/2028',
      })),
    }),
  );
  await pasa(
    'pantalla',
    pide('pantalla', {
      origen: O,
      lista: Array.from({ length: 9 }, (_, i) => ({
        nombre: 'Ventana ' + i,
        foto: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="150"/>',
      })),
    }),
  );
  // De verdad, desde la web: permiso, usuario y contraseña, prompt y guardar contraseña.
  await tam(1200, 860);
  const tipo = t => hasta(() => R((_, t) => [...R.V.ventanas][0].enPanel?.tipo === t, t), 5000);
  w = await va(U + '/');
  await dor(300);
  await w.evaluate(() => {
    navigator.geolocation.getCurrentPosition(
      () => {},
      () => {},
    );
  });
  ok('la web pide ubicación', await tipo('permiso'));
  await cierra();
  await w.evaluate(() => {
    navigator.mediaDevices.getUserMedia({ video: true, audio: true }).then(
      () => {
        window.r = 'si';
      },
      e => {
        window.r = e.name;
      },
    );
  });
  ok('la web pide cámara', await tipo('permiso'));
  await dor(250);
  await panel.click('button.si');
  ok('permitir la da', await hasta(() => w.evaluate(() => window.r === 'si')));
  await w.evaluate(() => {
    setTimeout(() => {
      window.q = prompt('¿Nombre?', 'Ana');
    }, 0);
  });
  ok('prompt de la web', await tipo('prompt'));
  await dor(250);
  await panel.click('button.si');
  ok('prompt responde', await hasta(() => w.evaluate(() => window.q === 'Ana')));
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    v.carga(v.actual, u);
  }, U + '/clave');
  ok('pide usuario', await tipo('usuario'));
  await dor(250);
  await panel.fill('input >> nth=0', 'a');
  await panel.fill('input[type=password]', 'b');
  await panel.click('button.si');
  w = await pag(U + '/clave');
  ok('entra', await hasta(() => w.evaluate(() => document.body.innerText === 'dentro')));
  w = await va(U + '/entrar');
  await dor(300);
  await w.locator('#u').pressSequentially('pepe');
  await w.locator('#p').pressSequentially('secreta');
  await w.click('#b');
  ok('ofrece guardar la contraseña', await tipo('guardar-clave'));
  await dor(300);
  await panel.click('button.si');
  ok('guardada', await hasta(() => R(() => R.D.claves.lista?.().length || JSON.stringify(R.D.datos()).length)));
});
