// Elegir el aparato que pide una web. Los aparatos son de mentira: se avisa de ellos como lo haría el motor, y nunca se abre ninguno.
require('./harness')(async ({ R, ok, dor, hasta, panel, foto, mira, caja, va, pag, U }) => {
  const URL = U + '/dos',
    O = new globalThis.URL(U).hostname;
  await R(() => {
    const r = process.mainModule.require;
    R.A = r(process.env.APP + '/windows/devices.js');
    R.ses = [...R.V.ventanas][0].wc.session;
    R.mando = { deviceId: 'm1', name: 'Mando rojo', vendorId: 0x54c, productId: 0x9cc, serialNumber: 'S1' };
    R.mando.collections = [{ usagePage: 1, usage: 5 }];
    R.otro = { ...R.mando, deviceId: 'm2', name: 'Mando azul', serialNumber: 'S2' };
    R.llave = {
      deviceId: 'k1',
      name: 'Llave FIDO',
      vendorId: 1,
      productId: 1,
      collections: [{ usagePage: 0xf1d0, usage: 1 }],
    };
    R.teclado = {
      deviceId: 't1',
      name: 'Teclado',
      vendorId: 2,
      productId: 1,
      collections: [{ usagePage: 1, usage: 6 }],
    };
    R.placa = {
      deviceId: 'u1',
      productName: 'Arduino Uno',
      manufacturerName: 'Arduino',
      vendorId: 0x2341,
      productId: 0x43,
      serialNumber: 'P1',
      configurations: [{ interfaces: [{ alternates: [{ interfaceClass: 255 }] }] }],
    };
    R.puerto = {
      portId: 'p1',
      portName: '/dev/ttyNOHAY0',
      displayName: 'Arduino Uno',
      vendorId: '9025',
      productId: '67',
    };
    // Como el motor: evento, lista y a quién contestar. Deja la respuesta en R.dicho.
    R.pideHid = l => {
      R.dicho = [];
      const v = [...R.V.ventanas][0];
      R.ses.emit('select-hid-device', { preventDefault: () => {} }, { deviceList: l, frame: v.wc.mainFrame }, (...x) =>
        R.dicho.push(x[0] ?? ''),
      );
    };
  });
  const dicho = n => hasta(() => R((_, n) => (R.dicho.length >= n ? R.dicho.join() || 'nada' : 0), n), 3000),
    abierto = () => hasta(() => R(() => [...R.V.ventanas][0].enPanel?.tipo === 'aparato'), 3000),
    texto = () => panel.innerText('#c'),
    boton = t => panel.locator(`button:text-is("${t}")`),
    puede = (o, x, tipo = 'hid') =>
      R((_, [o, x, tipo]) => R.A.permitido(R.ses, false, o, R.A.ficha(tipo, R[x])), [o, x, tipo]);
  await va(URL);
  await dor(400);

  await R(() => R.pideHid([R.mando, R.otro, R.llave, R.teclado]));
  ok('sale la lista', await abierto());
  await hasta(async () => /Mando rojo/.test(await texto()));
  ok(
    'dice qué web y qué aparatos',
    (await texto()).includes(O) && /Mando rojo[\s\S]*Mando azul/.test(await texto()),
    await texto(),
  );
  ok('sin llaves ni teclados', !/Llave|Teclado/.test(await texto()));
  ok('sin elegir no se conecta', await boton('Conectar').isDisabled());
  await caja('aparato');
  await mira('aparato', panel);
  foto('lista');
  await panel.getByLabel(/Mando azul/).check();
  await R(() => R.ses.emit('hid-device-removed', {}, { device: R.mando, frame: null }));
  ok('al desenchufar, se va de la lista', await hasta(async () => !/Mando rojo/.test(await texto())));
  ok('y lo marcado sigue', await panel.getByLabel(/Mando azul/).isChecked());
  await boton('Conectar').click();
  ok('la web recibe el elegido', (await dicho(1)) === 'm2', await R(() => R.dicho));
  ok('se recuerda ese', await puede(new globalThis.URL(U).origin, 'otro'));
  ok('y no el otro', !(await puede(new globalThis.URL(U).origin, 'mando')));
  ok('ni para otra web', !(await puede('https://otra.test', 'otro')));

  await R(() => R.pideHid([]));
  await abierto();
  ok('sin aparatos lo dice', await hasta(async () => /No hay ninguno conectado/.test(await texto())), await texto());
  foto('ninguno');
  await R(() => R.ses.emit('hid-device-added', {}, { device: R.llave, frame: null }));
  await R(() => R.ses.emit('hid-device-added', {}, { device: R.mando, frame: null }));
  ok('y al enchufar uno, sale', await hasta(async () => /Mando rojo/.test(await texto())));
  ok('la llave no', !/Llave/.test(await texto()));
  await boton('Cancelar').click();
  ok('al cancelar, la web recibe que no', (await dicho(1)) === 'nada');

  await R(() => R.pideHid([R.mando]));
  await abierto();
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.actual.pedidos[0].fin('k1');
  });
  ok('una respuesta que no está en la lista no vale', (await dicho(1)) === 'nada');

  await R(() => R.pideHid([R.mando]));
  await abierto();
  await va(U + '/icono');
  ok('al cambiar de página, que no', (await dicho(1)) === 'nada');

  await R((_, u) => void [...R.V.ventanas][0].nueva(u), URL);
  await dor(900);
  await R(() => R.pideHid([R.mando]));
  await abierto();
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.cierra(v.actual);
  });
  ok('al cerrar la pestaña, que no', (await dicho(1)) === 'nada');
  await dor(400);
  ok('una sola respuesta', (await R(() => R.dicho.length)) === 1);

  await va(URL);
  await R(() => {
    R.dicho = [];
    const v = [...R.V.ventanas][0];
    R.ses.emit('select-usb-device', { preventDefault() {} }, { deviceList: [R.placa], frame: v.wc.mainFrame }, x =>
      R.dicho.push(x ?? ''),
    );
  });
  await abierto();
  await panel.getByLabel(/Arduino Uno/).check();
  ok('USB, con su texto', /un aparato USB/.test(await texto()));
  await boton('Conectar').click();
  ok('y se elige', (await dicho(1)) === 'u1');
  await R(() => {
    R.dicho = [];
    R.ses.emit('select-serial-port', { preventDefault() {} }, [R.puerto], [...R.V.ventanas][0].wc, x =>
      R.dicho.push(x),
    );
  });
  await abierto();
  await panel.getByLabel(/ttyNOHAY0/).check();
  await boton('Conectar').click();
  ok('puerto serie', (await dicho(1)) === 'p1');
  ok(
    'sin número de serie no se guarda',
    (await R(() =>
      R.D.datos()
        .aparatos.map(x => x.tipo)
        .join(),
    )) === 'hid,usb',
  );

  // Lo de verdad, desde una web y con un gesto: la lista es la del equipo, así que solo se cancela.
  const p = await va(URL);
  await dor(700);
  for (const [tipo, js] of [
    ['usb', 'navigator.usb.requestDevice({filters:[]})'],
    ['hid', 'navigator.hid.requestDevice({filters:[]})'],
    ['serial', 'navigator.serial.requestPort()'],
  ]) {
    await p.evaluate(js => {
      window.r = '';
      document.onclick = () =>
        (0, eval)(js).then(
          x => (window.r = 'da ' + (x?.length ?? 1)),
          e => (window.r = e.name),
        );
    }, js);
    await p.click('h1');
    ok(tipo + ': la web saca la lista', await abierto(), await p.evaluate(() => window.r));
    await dor(200);
    await boton('Cancelar').click();
    const r = await hasta(() => p.evaluate(() => window.r), 4000);
    ok(tipo + ': y no se queda esperando', r === 'NotFoundError' || r === 'da 0', r);
  }
  ok(
    'sin elegir no llega a ninguno',
    (await p.evaluate(
      async () => (await navigator.hid.getDevices()).length + (await navigator.usb.getDevices()).length,
    )) === 0,
  );

  ok(
    'Bluetooth: se niega y se dice',
    await R(() => {
      const v = [...R.V.ventanas][0];
      let r,
        no = false;
      v.wc.emit('select-bluetooth-device', { preventDefault: () => (no = true) }, [{ deviceId: 'b1' }], x => (r = x));
      return no && r === '' && /Bluetooth/.test(v.abierto?.datos.texto);
    }),
  );
  console.log('· Bluetooth en las webs:', await p.evaluate(() => typeof navigator.bluetooth));

  await R(() => void R.V.conTor?.());
  ok(
    'con Tor se niega',
    await R(async () => {
      const v = [...R.V.ventanas].find(v => v.tor);
      let r;
      v.wc.session.emit(
        'select-hid-device',
        { preventDefault() {} },
        { deviceList: [R.mando], frame: v.wc.mainFrame },
        x => (r = x ?? 'nada'),
      );
      await new Promise(s => setTimeout(s, 300));
      const n = v.enPanel?.tipo;
      v.w.close();
      return r === 'nada' && n !== 'aparato';
    }),
  );

  await va('ruster://ajustes/#privacidad');
  const j = await pag('ruster://ajustes');
  await hasta(() => j.getByText('Aparatos que usan las webs').isVisible());
  ok('se ven en Ajustes', /Mando azul[\s\S]*Arduino Uno/.test(await j.innerText('body')));
  await j.evaluate(() => scrollTo(0, 1e5));
  await dor(200);
  await mira('ajustes', j);
  foto('ajustes');
  await j.locator('section', { hasText: 'Mando azul' }).last().getByRole('button', { name: 'Quitar' }).first().click();
  ok('y se quitan', await hasta(async () => !(await puede(new globalThis.URL(U).origin, 'otro'))));
  ok('de uno en uno', await puede(new globalThis.URL(U).origin, 'placa', 'usb'));
});
