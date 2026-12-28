// Con la VPN encendida: la web que la rechaza, la que no contesta y la que se escribe sin https. Tor es de mentira, y cada salida, una nueva.
require('./harness')(async ({ R, ok, dor, hasta, pag, panel, foto, mira, caja }) => {
  await R(() => {
    const r = process.mainModule.require,
      net = r('net'),
      http = r('http'),
      { EventEmitter } = r('events');
    R.N = r(process.env.APP + '/network/vpn.js');
    R.F = r(process.env.APP + '/network/vpn-refused.js');
    R.Y = r(process.env.APP + '/network/https.js');
    Object.assign(R.F.mandos, { espera: 300, reto: 2500, comentarios: /^http:\/\/video\.test\/next/ });
    R.salida = 0;
    R.pedidos = [];
    const web = http.createServer((q, s) => {
      const h = q.headers.host,
        no = (c, cab = {}) => {
          s.writeHead(c, { 'content-type': 'text/html; charset=utf-8', ...cab });
          s.end('<title>Error</title><h1>Access Denied</h1>');
        };
      if (/^\/no/.test(q.url)) return no(429);
      if (h === 'nunca.test' || (q.url === '/next' && R.salida < R.buena)) return no(403);
      if (h === 'segunda.test' && R.salida < R.buena) return no(403);
      if (h === 'reto.test') return no(403, { 'cf-mitigated': 'challenge' });
      s.writeHead(h === 'larga.test' ? 403 : 200, { 'content-type': 'text/html; charset=utf-8' });
      s.end(
        '<title>Bien</title><h1>Dentro</h1>' +
          ({
            'video.test': '<script>fetch("/next")</script>',
            'medias.test': '<link rel=stylesheet href=/no.css>',
            'ajena.test': '<link rel=stylesheet href=http://otra.test/no.css><script src=/no.js></script>',
          }[q.url === '/' && h] || '') +
          (h === 'larga.test' ? 'Mucho texto. '.repeat(400) : ''),
      );
    });
    web.listen(0, '127.0.0.1');
    R.N.mandos.abre = async (_, __, { nace }) => {
      const p = new EventEmitter(),
        vivos = new Set(),
        s = net.createServer(c => {
          vivos.add(c);
          c.on('error', () => {});
          c.once('data', () => {
            c.write(Buffer.from([5, 0]));
            c.once('data', b => {
              const n = b.toString('latin1', 5, 5 + b[4]),
                puerto = b.readUInt16BE(5 + b[4]);
              R.pedidos.push(n + ':' + puerto);
              // Lo cifrado no contesta, como hace una salida que quiere que se baje la guardia.
              if (puerto === 443 || n === 'muda.test') {
                c.write(Buffer.from([5, 5, 0, 1, 0, 0, 0, 0, 0, 0]));
                return c.end();
              }
              const d = net.connect(web.address().port, '127.0.0.1', () => {
                c.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]));
                c.pipe(d).pipe(c);
              });
              d.on('error', () => c.destroy());
            });
          });
        });
      p.kill = () => {
        for (const c of vivos) c.destroy();
        s.close();
        p.emit('exit');
      };
      nace(p);
      R.salida++;
      await new Promise(z => s.listen(0, '127.0.0.1', z));
      return { proceso: p, socks: s.address().port };
    };
    R.D.datos().paises = { cuando: Date.now(), lista: [{ pais: 'dk', ms: 700, fallos: 0 }] };
    return R.N.pon('dk').then(() => R.N.listo());
  });
  // Al cambiar de salida se corta lo que hubiera a medias: se espera, para medir solo lo de esa web.
  const lista = () => hasta(() => R(() => R.N.texto() === 'listo')),
    ve = async u => {
      await lista();
      await R((_, u) => {
        const v = [...R.V.ventanas][0];
        v.abierto = null;
        R.Y.acepta(v.ses, u); // Las webs de prueba no van cifradas, y con la VPN gratuita se preguntaría.
        v.carga(v.actual, u);
      }, u);
    },
    dice = t => hasta(async () => (await R(() => [...R.V.ventanas][0].abierto?.datos.texto || '')).includes(t), 6000),
    calla = async () => (await dor(1200), !(await R(() => [...R.V.ventanas][0].abierto))),
    titulo = () => R(() => [...R.V.ventanas][0].actual.titulo),
    pulsa = t => panel.locator(`button:text-is("${t}")`).click();

  await ve('http://bien.test/');
  await hasta(async () => (await titulo()) === 'Bien');
  ok('si la web abre, no dice nada', await calla());
  await ve('http://larga.test/');
  await hasta(async () => (await titulo()) === 'Bien');
  ok('ni si contesta 403 con la página entera', await calla());

  await R(() => (R.buena = R.salida + 1));
  await ve('http://segunda.test/');
  ok('si la rechaza, lo dice', await dice('segunda.test no admite esta salida de la VPN'));
  await dor(300);
  await caja('aviso');
  await mira('aviso', panel);
  foto('aviso');
  const antes = await R(() => R.salida);
  await pulsa('Probar otra');
  ok('con otra salida, entra', await hasta(async () => (await titulo()) === 'Bien', 8000), await titulo());
  ok('y es otra', (await R(() => R.salida)) === antes + 1);
  ok('sin volver a avisar', await calla());

  await ve('http://nunca.test/');
  for (let i = 0; i < 3; i++) {
    ok('ofrece otra ' + (i + 1), await dice('no admite esta salida'));
    await dor(200);
    await pulsa('Probar otra');
    await dor(300);
  }
  ok('si ninguna vale, lo dice claro', await dice('Para entrar hay que apagarla'));
  await dor(300);
  foto('ninguna');
  await pulsa('Ver la VPN');
  ok('y lleva a Ajustes', !!(await pag('ruster://ajustes/#seguridad')));
  await R(() => [...R.V.ventanas][0].cierra([...R.V.ventanas][0].actual));

  // Lo aprendido vale para otro día.
  const memo = () => R(() => R.D.datos().vpnWebs);
  let m = await memo();
  ok('recuerda con qué país entró una', m['segunda.test']?.pais === 'dk' && !m['bien.test'], m);
  ok('y que la otra no quiere ninguno', m['nunca.test']?.ninguna === true, m);
  await R(() => {
    const { probadas } = R.F;
    probadas.clear();
  });
  await ve('http://nunca.test/');
  ok('la próxima vez lo dice a la primera', await dice('Para entrar hay que apagarla'));
  await R(() => ([...R.V.ventanas][0].privada = 'x'));
  await ve('http://nunca.test/');
  ok('de incógnito no usa lo aprendido', await dice('no admite esta salida'));
  await R(() => ([...R.V.ventanas][0].privada = null));
  await R(() => {
    R.D.datos().vpnWebs['segunda.test'].pais = 'no';
    R.buena = R.salida + 1;
  });
  await ve('http://segunda.test/');
  ok('ofrece el país que valió', await dice('Otro día entró por Noruega'));
  await dor(300);
  await caja('recordada');
  await mira('recordada', panel);
  foto('recordada');
  await pulsa('Cambiar');
  ok(
    'y con él entra',
    await hasta(async () => (await titulo()) === 'Bien' && (await R(() => R.N.pais())) === 'no', 8000),
  );
  await R(() => {
    R.D.datos().vpnWebs['nunca.test'].t -= 15 * 86400e3;
  });
  await ve('http://nunca.test/');
  ok('a las dos semanas lo olvida', await dice('no admite esta salida'));
  await R(() => {
    R.F.olvida();
    return R.N.pon('dk').then(() => R.N.listo());
  });

  await R(() => (R.buena = R.salida + 2));
  await ve('http://video.test/');
  for (let i = 0; i < 2; i++) {
    ok(
      'si la página abre pero faltan los comentarios, lo dice ' + (i + 1),
      await dice('esta salida de la VPN: no saldrán los comentarios'),
    );
    await dor(200);
    await pulsa('Probar otra');
    await dor(300);
  }
  await hasta(async () => (await titulo()) === 'Bien' && (await R(() => R.salida >= R.buena)));
  ok('y calla cuando ya salen', await calla());

  await ve('http://medias.test/');
  ok(
    'si le niegan los estilos, avisa de que se verá a medias',
    await dice('medias.test no admite esta salida de la VPN: puede verse a medias'),
  );
  await dor(200);
  foto('medias');
  await ve('http://ajena.test/');
  await hasta(async () => (await titulo()) === 'Bien');
  ok('lo de otra web o un script suelto no cuenta', await calla());

  await ve('http://reto.test/');
  ok('si está comprobando que no eres un robot, espera', await calla());
  ok('y solo avisa si no entra', await dice('reto.test no admite'));

  await ve('http://muda.test/');
  const e = await pag('ruster://error');
  ok(
    'si no contesta, explica que puede ser la VPN',
    await hasta(() => e.evaluate(() => /La VPN está encendida/.test(document.body.innerText))),
  );
  ok('sin ofrecer ir sin cifrar', !(await e.getByRole('button', { name: 'Probar sin cifrar' }).isVisible()));
  await mira('error', e);
  foto('error');
  const s0 = await R(() => ((R.pedidos.length = 0), R.salida));
  await e.getByRole('button', { name: 'Probar otra salida' }).click();
  ok('y el botón cambia de salida', await hasta(async () => (await R(() => R.salida)) === s0 + 1));
  ok('y lo intenta otra vez', await hasta(() => R(() => R.pedidos.includes('muda.test:80'))));
  await dor(600);

  await R(() => {
    const v = [...R.V.ventanas][0];
    R.pedidos.length = 0;
    v.ir('escrita.test');
  });
  const c = await hasta(async () => {
    const x = await pag('ruster://error');
    return (
      x &&
      (await x
        .getByRole('button', { name: 'Probar sin cifrar' })
        .isVisible()
        .catch(() => false)) &&
      x
    );
  });
  ok(
    'escrita sin https, no baja sola a lo que va sin cifrar',
    !!c && (await R(() => R.pedidos.every(x => x.endsWith(':443')))),
    await R(() => R.pedidos),
  );
  await mira('sin cifrar', c);
  foto('sin-cifrar');
  await c.getByRole('button', { name: 'Probar sin cifrar' }).click();
  ok('pero se puede elegir', await hasta(async () => (await titulo()) === 'Bien'));

  await R(() => {
    const v = [...R.V.ventanas][0];
    R.pedidos.length = 0;
    v.carga(v.actual, 'http://enlace.test/');
  });
  ok(
    'un enlace http tampoco baja solo',
    await hasta(async () => {
      const x = await pag(/^ruster:\/\/error\/.*enlace\.test/);
      return x && (await x.getByRole('button', { name: 'Probar sin cifrar' }).isVisible());
    }),
    await R(() => R.pedidos),
  );
  ok('ni pide nada en claro', await R(() => R.pedidos.every(x => x.endsWith(':443'))), await R(() => R.pedidos));

  await R(() => R.N.pon(''));
  ok('sin VPN, no hay aviso', await R(() => !R.N.cambiaSalida()));
});
