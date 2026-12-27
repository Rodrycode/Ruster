// Todo Ruster desde otro país: se elige en Ajustes, se ve en la barra y, si se cae, no sale nada. Tor es de mentira: un proxy que apunta por
// dónde se le pide salir y lo lleva a la web de la prueba.
require('./harness')(async ({ R, ok, dor, hasta, pag, barra, va, mira, tam, foto, TAMS, U }) => {
  await R((_, puerto) => {
    const r = process.mainModule.require,
      net = r('net'),
      { EventEmitter } = r('events'),
      N = (R.N = r(process.env.APP + '/network/vpn.js'));
    Object.assign(R, { pedidos: [], abiertos: [], fallan: false, P: r(process.env.APP + '/network/proxy.js') });
    R.T = r(process.env.APP + '/network/tor.js');
    R.D.datos().paises = {
      cuando: Date.now(),
      lista: [
        { pais: 'dk', ms: 700, fallos: 0 },
        { pais: 'fr', ms: 800, fallos: 0 },
      ],
    };
    N.mandos.abre = async (carpeta, args, { va, nace }) => {
      const p = new EventEmitter(),
        vivos = new Set(),
        s = net.createServer(c => {
          vivos.add(c);
          c.on('error', () => {});
          c.once('data', () => {
            c.write(Buffer.from([5, 0]));
            c.once('data', b => {
              const n = b[4];
              R.pedidos.push(b[3] === 3 ? b.toString('latin1', 5, 5 + n) : 'dirección ' + b[3]);
              const d = net.connect(puerto, '127.0.0.1', () => {
                c.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]));
                c.pipe(d).pipe(c);
              });
              d.on('error', () => c.destroy());
            });
          });
        });
      p.kill = () => {
        if (p.muerto) return;
        p.muerto = true;
        for (const c of vivos) c.destroy();
        s.close();
        p.emit('exit');
      };
      nace(p);
      va('45');
      await new Promise(z => setTimeout(z, 900));
      if (R.fallan) throw Error('Tor no ha conseguido conectar');
      await new Promise(z => s.listen(0, '127.0.0.1', z));
      R.abiertos.push({ p, args });
      return { proceso: p, socks: s.address().port };
    };
  }, +new URL(U).port);
  const X = U.replace('localhost', 'fuera.test'),
    boton = () =>
      barra.evaluate(() => {
        const b = document.getElementById('vpn');
        return { ve: b.offsetWidth > 0, k: b.className, t: b.title, r: document.getElementById('privada').textContent };
      }),
    vpn = k => hasta(async () => (await boton()).k === k),
    pide = u =>
      R(
        (_, u) =>
          R.V.ventanas
            .values()
            .next()
            .value.ses.fetch(u)
            .then(
              r => r.status,
              () => 0,
            ),
        u,
      );
  ok(
    'apagada, el botón está y lo dice',
    (await boton()).ve && /VPN apagada/.test((await boton()).t) && !(await boton()).r,
  );
  ok('y se sale por la conexión de siempre', (await pide(X + '/')) === 200 && !(await R(() => R.pedidos.length)));

  await barra.click('#vpn');
  const p = await pag('ruster://ajustes/#seguridad'),
    opcion = n => p.getByRole('radio', { name: n }),
    elegida = () => p.locator('[role=radio][aria-checked=true]').getAttribute('aria-label'),
    interruptor = p.getByLabel('VPN', { exact: true });
  ok('al pulsarlo, a donde se elige', !!p);
  ok(
    'lo elegido es la conexión normal',
    /Mi conexión normal/.test(await elegida()) && !(await interruptor.isChecked()),
  );
  foto('vpn-apagada');
  await opcion('Dinamarca').click();
  ok(
    'mientras conecta, lo dice',
    (await vpn('va')) && /Conectando la VPN: Dinamarca/.test((await boton()).r),
    await boton(),
  );
  ok('y mientras tanto no sale nada', (await pide(X + '/')) === 0);
  ok('se enciende', await vpn('si'));
  const b = await boton();
  ok('al pasar el ratón, el país', /navegas desde Dinamarca/.test(b.t), b);
  ok('y junto a las pestañas, también', b.r === 'VPN: Dinamarca' && (await barra.locator('#privada').isVisible()), b);
  ok(
    'Tor sale solo por ese país',
    /--ExitNodes,\{dk\},--StrictNodes,1/.test(await R(() => String(R.abiertos[0].args))),
  );
  ok('queda guardado', (await R(() => R.D.datos().vpn)) === 'dk');
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('vpn ' + w, p);
    await mira('barra con vpn ' + w, barra);
    foto('vpn-' + w);
  }
  await tam(1360, 900);
  const t = await va(X + '/dos');
  ok(
    'una web normal se abre por ahí',
    !!t && (await R(() => R.pedidos.includes('fuera.test'))),
    await R(() => R.pedidos),
  );
  ok(
    'este equipo se sigue abriendo directo',
    (await pide(U + '/')) === 200 && !(await R(() => R.pedidos.includes('localhost'))),
  );
  ok('los vídeos salen por ahí', /^socks5h:\/\/127\.0\.0\.1:\d{4,}$/.test(await R(() => R.P.descargas())));
  ok('pero Tor no sale por sí mismo', JSON.stringify(await R(() => R.T.porProxy())) === '[]');
  ok(
    'las videollamadas no enseñan la dirección',
    (await R(() => R.V.ventanas.values().next().value.wc.getWebRTCIPHandlingPolicy())) === 'disable_non_proxied_udp',
  );
  await R(() => (R.pedidos.length = 0));
  await R((_, u) => void R.V.privada(u), X + '/dos');
  ok('la de incógnito también', await hasta(() => R(() => R.pedidos.includes('fuera.test'))));
  foto('vpn-incognito');
  await R(() => R.cierra([...R.V.ventanas].at(-1)));

  await R(() => {
    R.fallan = true;
    R.abiertos[0].p.kill();
  });
  ok('si se cae, avisa', (await vpn('mal')) && /sin conexión/.test((await boton()).r));
  await R(() => (R.pedidos.length = 0));
  ok('y no sale por otro sitio', (await pide(X + '/')) === 0);
  foto('vpn-caida');
  await R(() => (R.fallan = false));
  ok('vuelve sola', await hasta(async () => (await boton()).k === 'si', 12000));

  await va('ruster://ajustes/#seguridad');
  await opcion('Francia').click();
  ok(
    'se cambia de país',
    (await hasta(async () => /desde Francia/.test((await boton()).t))) && (await R(() => R.N.pais())) === 'fr',
  );
  ok('y el de antes se apaga', await R(() => R.abiertos.slice(0, -1).every(x => x.p.muerto)));
  await opcion('Mi conexión normal').click();
  ok(
    'se vuelve a la normal pulsándola',
    (await hasta(async () => (await boton()).k === '')) && (await R(() => R.D.datos().vpn)) === '',
  );
  await dor(400);
  await R(() => (R.pedidos.length = 0));
  ok('y se vuelve a la conexión de siempre', (await pide(X + '/')) === 200 && !(await R(() => R.pedidos.length)));
  await interruptor.click();
  ok(
    'el interruptor la enciende con el último',
    await hasta(async () => /desde Francia/.test((await boton()).t), 9000),
  );
  ok('y se ve elegido', await hasta(async () => /Francia/.test(await elegida())));
  await interruptor.click();
  ok('y la apaga', await hasta(async () => (await boton()).k === ''));
  await dor(300);
  ok('sin dejar nada encendido', await R(() => R.abiertos.every(x => x.p.muerto)));
});
