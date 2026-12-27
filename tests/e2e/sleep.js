// Dormir pestañas: vuelven donde estaban, y no se duerme lo que está en uso.
const http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, pag, barra, tam, foto, mira, va, U }) => {
  const larga = '<div style="height:4000px">largo</div>',
    WEB = {
      '/uno': '<title>Uno</title><h1>Uno</h1><a href=/dos>dos</a>' + larga,
      '/dos': '<title>Dos</title><link rel=icon href=/i.svg><h1>Dos</h1><a href=/tres>tres</a>' + larga,
      '/tres': '<title>Tres</title><h1>Tres</h1>',
      '/campo': '<title>Campo</title><form><input id=a><textarea id=t></textarea><input type=checkbox id=c></form>',
      '/react':
        '<title>React</title><input id=a oninput="this.setAttribute(\'value\',this.value)"><button>otra cosa</button>',
      '/busca': '<title>Busca</title><form onsubmit="return false"><input id=a name=q></form>',
      '/rico': '<title>Rico</title><div id=a contenteditable>hola</div>',
      '/sombra':
        '<title>Sombra</title><div id=s></div><script>s.attachShadow({mode:"open"}).innerHTML="<input id=a>"</script>',
      '/marco': '<title>Marco</title><iframe id=f src="http://otra.test:PUERTO/campo"></iframe>',
      '/editor':
        '<title>Editor</title><iframe id=f></iframe><script>const d=f.contentDocument;d.open();d.write("<body>nota");d.close();d.designMode="on"</script>',
      '/salir': '<title>Salir</title><h1>x</h1><script>onbeforeunload=e=>e.preventDefault()</script>',
      '/enviada': '<title>Enviada</title><h1>Recibido</h1>',
      '/manda': '<title>Manda</title><form method=post action=/enviada><button id=b>Mandar</button></form>',
      '/abre': '<title>Abre</title><button id=b onclick="window.open(\'/abierta\')">abrir</button>',
      '/abierta': '<title>Abierta</title><h1>Abierta</h1>',
      '/suelta': '<title>Suelta</title><h1>Suelta</h1>',
    };
  const s = http
    .createServer((q, w) => {
      if (q.url === '/i.svg') {
        w.writeHead(200, { 'content-type': 'image/svg+xml' });
        return w.end(
          '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><rect width="9" height="9" fill="red"/></svg>',
        );
      }
      w.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      w.end(
        '<!doctype html><meta name=color-scheme content="light dark">' +
          (WEB[q.url] || q.url).replace('PUERTO', s.address().port),
      );
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const W = `http://web.test:${s.address().port}`;
  await tam(1200, 860);
  await R(({ Menu }) => {
    const m = n => process.mainModule.require(process.env.APP + '/' + n);
    R.S = m('windows/sleep.js');
    R.S.mandos.captada = () => false; // Playwright las captura todas.
    R.v = () => [...R.V.ventanas][0];
    R.p = t => R.v().pestanas.find(p => p.titulo === t);
    R.duerme = (t, ya) => R.v().duerme(R.p(t), ya);
    Menu.buildFromTemplate = t => {
      R.menu = t;
      return { popup: () => 0 };
    };
  });
  const abre = async (r, t) => {
      await R((_, u) => void R.v().nueva(u), W + r);
      return hasta(async () => {
        const p = await pag(W + r, 300);
        return (await p.title()) === t && p;
      });
    },
    atras = () => R(() => R.v().elige(R.v().pestanas[0])),
    duerme = (t, ya) => R((_, [t, ya]) => R.duerme(t, ya), [t, ya]),
    dormida = t => R((_, t) => !R.p(t).vista, t);

  // Vuelve al mismo sitio, con su historial.
  let p = await abre('/uno', 'Uno');
  await p.click('a');
  await hasta(async () => (await p.title()) === 'Dos');
  await p.evaluate(() => scrollTo(0, 1500));
  await dor(1500);
  ok('la que se ve no se duerme', /viendo/.test(await duerme('Dos', true)));
  await R(() => {
    const v = R.v();
    v.silencia(R.p('Dos'));
    v.zoom(1);
  });
  await atras();
  const no = await duerme('Dos');
  ok('se duerme', no === '' && (await dormida('Dos')), no);
  ok(
    'sigue en su sitio, con icono y silencio',
    await R(() => R.p('Dos').icono.startsWith('data:') && R.p('Dos').mudo && R.v().pestanas.length === 2),
  );
  const f = barra.locator('.p', { hasText: 'Dos' });
  ok(
    'se ve apagada y lo dice',
    await hasta(
      async () =>
        (await f.getAttribute('aria-label')) === 'Dos (dormida)' && (await f.evaluate(e => e.matches('.duerme'))),
    ),
  );
  await dor(200);
  await mira('barra', barra);
  foto('dormida');
  await f.click();
  p = await hasta(async () => {
    const x = await pag(W + '/dos', 300);
    return (await x.title()) === 'Dos' && x;
  });
  ok(
    'despierta en el mismo punto',
    await hasta(async () => Math.abs((await p.evaluate(() => scrollY * devicePixelRatio)) - 1500) < 60),
    await p.evaluate(() => scrollY),
  );
  ok('callada y con su zoom', await R(() => R.v().wc.isAudioMuted() && R.v().wc.getZoomLevel() === 0.5));
  ok('con Atrás', await R(() => R.v().wc.navigationHistory.canGoBack()));
  await barra.click('#atras');
  ok('y funciona', await hasta(() => R((_, u) => R.v().actual.url === u, W + '/uno')), await R(() => R.v().actual.url));
  await hasta(() => R(() => !R.v().actual.cargando && !R.v().actual.pide)); // Cargando no se duerme.
  await atras();
  const otra = await duerme('Uno');
  ok('otra vez, ahora con Adelante', otra === '', otra);
  await R(() => R.v().elige(R.p('Uno')));
  ok('sigue estando', await hasta(() => R(() => R.v().wc.navigationHistory.canGoForward())));
  await R(() => {
    R.v().zoom(0);
    R.v().silencia(R.v().actual);
  });

  // Lo escrito.
  const teclea = async (r, t, hace) => {
    const p = await abre(r, t);
    await hace(p);
    await dor(150);
    await atras();
    const x = await duerme(t, true);
    await R((_, t) => R.p(t) && R.v().cierra(R.p(t)), t);
    await dor(150);
    return x;
  };
  const escrito = /escrito/;
  for (const [n, r, t, h] of [
    ['una casilla', '/campo', 'Campo', p => p.locator('#a').pressSequentially('hola')],
    ['un texto', '/campo', 'Campo', p => p.locator('#t').pressSequentially('hola')],
    ['una marca', '/campo', 'Campo', p => p.click('#c')],
    ['una que copia lo escrito en su atributo', '/react', 'React', p => p.locator('#a').pressSequentially('hola')],
    ['un editor', '/rico', 'Rico', p => p.locator('#a').pressSequentially('hola')],
    ['dentro de un componente', '/sombra', 'Sombra', p => p.locator('#a').pressSequentially('hola')],
    ['en un marco de otra web', '/marco', 'Marco', p => p.frameLocator('#f').locator('#a').pressSequentially('hola')],
    ['un editor en su marco', '/editor', 'Editor', async () => {}],
  ]) {
    const x = await teclea(r, t, h);
    ok('no se duerme con ' + n, escrito.test(x), x);
  }
  for (const [n, r, t, h] of [
    ['sin tocar nada', '/campo', 'Campo', async () => {}],
    [
      'si se borra',
      '/campo',
      'Campo',
      async p => {
        await p.locator('#a').pressSequentially('h');
        await p.press('#a', 'Backspace');
      },
    ],
    [
      'con una búsqueda ya enviada',
      '/busca',
      'Busca',
      async p => {
        await p.locator('#a').pressSequentially('gato');
        await p.press('#a', 'Enter');
      },
    ],
    ['con un editor sin tocar', '/rico', 'Rico', p => p.click('#a')],
    ['con un marco sin tocar', '/marco', 'Marco', async () => {}],
  ]) {
    const x = await teclea(r, t, h);
    ok('se duerme ' + n, x === '', x);
  }
  let x = await teclea('/salir', 'Salir', p => p.click('h1'));
  ok('no, si la web dice que hay cambios sin guardar', /sin guardar/.test(x), x);
  p = await abre('/manda', 'Manda');
  await p.click('#b');
  await hasta(() => R(() => !!R.p('Enviada') && !R.v().actual.cargando));
  await atras();
  x = await duerme('Enviada', true);
  ok('ni la respuesta a un formulario', /formulario/.test(x), x);
  p = await abre('/abre', 'Abre');
  await R(() => void (R.v().actual.gesto = Date.now())); // Los clics de Playwright no pasan por la ventana.
  await p.click('#b');
  await hasta(() => R(() => !!R.p('Abierta')));
  await dor(400);
  await atras();
  x = await duerme('Abierta', true);
  ok('ni la que depende de otra', /depende/.test(x), x);

  // Sonido, llamada, descarga y lo demás.
  await abre('/suelta', 'Suelta');
  await R(() =>
    R.v().wc.executeJavaScript(
      '{const a=new AudioContext(),o=a.createOscillator();o.connect(a.destination);o.start();window.para=()=>a.close()};0',
      true,
    ),
  );
  await hasta(() => R(() => R.v().actual.suena));
  await atras();
  x = await duerme('Suelta', true);
  ok('no se duerme sonando', /sonando/.test(x), x);
  await R(() => R.p('Suelta').vista.webContents.executeJavaScript('para();0'));
  await hasta(() => R(() => !R.p('Suelta').suena));
  x = await duerme('Suelta');
  ok('ni recién callada, sola', /acaba de sonar/.test(x), x);
  await R(({ systemPreferences }, u) => {
    R.D.datos().permisos[u + '|micro'] = R.D.datos().permisos[u + '|camara'] = true;
  }, U);
  await R((_, u) => void R.v().nueva(u), U + '/dos');
  p = await pag(U + '/dos');
  await hasta(() => R(() => !!R.p('Dos') && !R.v().actual.cargando));
  await p.evaluate(() =>
    navigator.mediaDevices.getUserMedia({ audio: true, video: true }).then(s => ((window.s = s), 1)),
  );
  await atras();
  x = await R(() => R.v().duerme(R.v().pestanas.at(-1), true));
  ok('ni en una llamada', /cámara/.test(x), x);
  await R(() => R.v().elige(R.v().pestanas.at(-1)));
  await va(U + '/');
  await R(() =>
    R.v().pestanas.at(-1).vista.webContents.executeJavaScript('document.getElementById("lenta").click()', true),
  );
  await hasta(() => R(() => R.V.Ventana.bajando(R.v().pestanas.at(-1))));
  await dor(300);
  await atras();
  x = await R(() => R.v().duerme(R.v().pestanas.at(-1), true));
  ok('ni bajando algo', /bajando/.test(x), x);
  x = await R(() => R.v().duerme(R.v().pestanas[0], true));
  ok('una página de Ruster no se duerme', x !== '', x);

  // El menú.
  await abre('/tres', 'Tres');
  await atras();
  const menu = t =>
      R((_, t) => {
        R.v().menuPestana(R.p(t));
        return R.menu.filter(x => /orm/.test(x.label || '')).map(x => [x.label, x.enabled !== false, !!x.checked]);
      }, t),
    pulsa = n => R((_, n) => void R.menu.find(x => x.label === n).click(), n);
  ok(
    'en el menú',
    (await menu('Tres')).join('|') === 'Dormir ahora,true,false|No dormir esta web,true,false',
    await menu('Tres'),
  );
  await pulsa('No dormir esta web');
  ok(
    'se excluye la web entera',
    (await R(() => R.D.datos().despiertas.join())) === 'web.test' && /elegido/.test(await duerme('Tres', true)),
  );
  await menu('Tres');
  await pulsa('No dormir esta web');
  await menu('Tres');
  await pulsa('Dormir ahora');
  ok('Dormir ahora', await hasta(() => dormida('Tres')));
  ok('y ya no se ofrece', (await menu('Tres'))[0].join() === 'Dormida,false,false');
  await R(() => R.v().cierra(R.p('Tres')));
  ok('dormida, se cierra', await hasta(() => R(() => !R.p('Tres'))));

  // Sola, con el tiempo.
  await R(() => {
    for (const p of R.v().pestanas.slice(1)) p.vista?.webContents.close();
  });
  await hasta(() => R(() => R.v().pestanas.length === 1));
  await abre('/uno', 'Uno');
  await abre('/dos', 'Dos');
  const quietas = async (min, hace) => {
    await R(
      (_, [min, hace]) => {
        R.D.datos().dormir = min;
        R.p('Uno').visto = Date.now() - hace * 60e3;
        return R.S.ronda();
      },
      [min, hace],
    );
    return dormida('Uno');
  };
  ok('antes de tiempo, no', !(await quietas(120, 119)));
  ok('con «Nunca», tampoco', !(await quietas(0, 5000)));
  ok('pasado el tiempo, sí', await quietas(120, 121));
  ok('la que se ve, nunca', !(await dormida('Dos')));
  // Cerrar o entrar mientras se duerme.
  await R(() => R.v().elige(R.p('Uno')));
  await dor(500);
  await R(() => {
    const v = R.v();
    v.elige(R.p('Dos'));
    R.promesa = v.duerme(R.p('Uno'), true);
    v.elige(R.p('Uno'));
  });
  await dor(800);
  ok('entrar en ella justo entonces', await R(() => !!R.p('Uno').vista && R.v().actual === R.p('Uno')));

  // Con Tor sale por Tor, y de una privada no queda nada apuntado.
  const tor = await R(async (_, u) => {
    let veces = 0;
    const v0 = R.V.Ventana.prototype.conTor;
    R.V.Ventana.prototype.conTor = async () => void veces++;
    const T = process.mainModule.require(process.env.APP + '/network/tor.js');
    T.cifrada = () => '';
    const v = R.V.conTor(u);
    v.nueva('ruster://inicio/');
    const p = v.pestanas[0],
      espera = f =>
        (async () => {
          for (let i = 0; i < 60 && !f(); i++) await new Promise(r => setTimeout(r, 100));
        })();
    await espera(() => !p.cargando && !p.pide);
    // La red de Tor no está: la página es la de error, y esas no se duermen. Se mira solo por dónde vuelve.
    const antes = veces;
    p.sueno = { entradas: [{ url: u, title: 'x' }], indice: 0 };
    p.durmiendo = () => {};
    p.vista.webContents.close();
    await espera(() => !p.vista);
    v.elige(p);
    await espera(() => veces > antes);
    v.ponDespierta('https://secreta.test/', true);
    const r = {
      pasa: veces > antes,
      ses: p.vista.webContents.session === v.ses,
      si: v.noDuerme('https://a.secreta.test/'),
      guardado: R.D.datos().despiertas.length,
    };
    R.V.Ventana.prototype.conTor = v0;
    await R.cierra(v);
    return r;
  }, W + '/uno');
  ok('con Tor, despierta por Tor', tor.pasa && tor.ses, tor);
  ok('lo excluido en una privada no se guarda', tor.si && tor.guardado === 0, tor);

  // Ajustes.
  await R(() => {
    R.D.datos().despiertas = ['correo.test'];
    R.v().abreInterna('ruster://ajustes/#general');
  });
  const a = await pag('ruster://ajustes/');
  const sel = a.getByLabel('Dormir las pestañas que no uses');
  await sel.selectOption('30');
  ok('se cambia en Ajustes', await hasta(() => R(() => R.D.datos().dormir === 30)));
  await sel.scrollIntoViewIfNeeded();
  await mira('ajustes', a);
  foto('ajustes');
  await a.locator('.f', { hasText: 'correo.test' }).getByText('Quitar').click();
  ok('y se quita una web', await hasta(() => R(() => !R.D.datos().despiertas.length)));
  s.closeAllConnections();
  s.close();
});
