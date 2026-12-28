// Dos webs a la vez: cuál es la activa, que todo hable de ella y que la otra no pueda hacerse pasar por ella.
const http = require('http'),
  cp = require('child_process');
require('./harness')(async ({ a, R, ok, dor, hasta, barra, panel, tam, foto, mira, U }) => {
  const s = http
    .createServer((q, w) => {
      const n = new URL(q.url, 'http://x').pathname.slice(1);
      w.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      w.end(
        `<title>${n}</title><body style="margin:0;font:16px sans-serif"><h1>${n}</h1><input id=t style="width:150px"><p><button id=full onclick="document.body.requestFullscreen()">entera</button><p><a href="/enlace">enlace</a>` +
          (n === 'marco'
            ? `<br><iframe id=m src="http://dentro.test:${s.address().port}/dentro" style="width:200px;height:120px"></iframe>`
            : ''),
      );
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const W = (h, n) => `http://${h}.test:${s.address().port}/${n}`;
  await tam(1200, 860);
  await R(
    (_, l) => {
      R.v = i => [...R.V.ventanas][i || 0];
      R.p = n => R.v().pestanas.find(p => p.titulo === n);
      for (const u of l) R.v().nueva(u, { delante: false });
      R.ve = () =>
        R.v()
          .aLaVista()
          .map(p => p.titulo);
    },
    [W('uno', 'uno'), W('marco', 'marco'), W('tres', 'tres')],
  );
  await hasta(() => R(() => ['uno', 'marco', 'tres'].every(R.p)));
  const activa = () => R(() => R.v().actual.titulo),
    dice = () => barra.inputValue('#u'),
    // Un clic de verdad, por el sistema: pasa por el mismo camino que el del usuario.
    clic = async (n, x, y) => {
      const p = await R(
        (_, [n, x, y]) => {
          const p = R.p(n),
            b = p.vista.getBounds(),
            w = R.v().w.getContentBounds();
          return [w.x + b.x + x, w.y + b.y + y];
        },
        [n, x, y],
      );
      cp.spawnSync('xdotool', ['mousemove', ...p.map(String), 'click', '1']);
      await dor(400);
    },
    // La de la pestaña: Ruster abre a veces otra oculta con la misma dirección, y ahí no se puede pulsar.
    web = n =>
      hasta(async () => {
        await R((_, n) => R.p(n).vista.webContents.executeJavaScript('window.esLaPestana = true'), n);
        for (const p of a.windows())
          if (
            new RegExp(`\\.test:\\d+/${n}$`).test(p.url()) &&
            (await p.evaluate(() => window.esLaPestana).catch(() => 0))
          )
            return p;
      });

  await R(() => R.v().elige(R.p('uno')));
  await R(() => R.v().alLado(R.p('marco')));
  await dor(500);
  let m = await R(() => {
    const v = R.v(),
      [x, y] = ['uno', 'marco'].map(n => R.p(n).vista.getBounds());
    return { x, y, z: v.zona(), ve: R.ve(), n: v.pestanas.filter(p => p.vista?.getVisible()).length };
  });
  ok('se ven las dos', m.ve.join() === 'uno,marco' && m.n === 2, m);
  ok('sin pisarse ni salirse', m.x.x + m.x.width < m.y.x && m.y.x + m.y.width <= m.z.x + m.z.width && m.x.y > m.z.y, m);
  ok('la activa sigue siendo la misma', (await activa()) === 'uno' && (await dice()) === W('uno', 'uno'));
  const rotulos = () =>
    barra.evaluate(() =>
      [...document.querySelectorAll('.mitad')].map(x =>
        [x.classList.contains('si'), x.querySelector('bdi').textContent].join(' '),
      ),
    );
  ok(
    'cada una con su web, y se sabe cuál es',
    (await rotulos()).join() === 'true uno.test,false marco.test',
    await rotulos(),
  );
  await mira('barra', barra);
  foto('dos');

  // El ratón.
  await clic('marco', 60, 68);
  ok('al pulsar en la otra pasa a ser la activa', (await activa()) === 'marco', await activa());
  ok(
    'y la barra es la suya',
    (await dice()) === W('marco', 'marco') && (await rotulos())[1] === 'true marco.test',
    await dice(),
  );
  ok(
    'sin perder el foco de lo pulsado',
    await (await web('marco')).evaluate(() => document.activeElement.id === 't' && document.hasFocus()),
  );
  cp.spawnSync('xdotool', ['type', '--delay', '60', 'hola']);
  await dor(300);
  ok(
    'se escribe ahí',
    (await (await web('marco')).inputValue('#t')) === 'hola',
    await (await web('marco')).inputValue('#t'),
  );
  foto('otra');
  await clic('uno', 300, 300);
  ok('y vuelta', (await activa()) === 'uno');
  await clic('marco', 60, 240);
  ok(
    'también dentro de un marco de otra web',
    (await activa()) === 'marco' && (await dice()) === W('marco', 'marco'),
    await activa(),
  );

  // La otra no puede hacer nada en nombre de la activa.
  await clic('uno', 60, 68);
  await (
    await web('marco')
  ).evaluate(() => {
    window.focus();
    document.getElementById('t').focus();
  });
  await R(() => R.p('marco').vista.webContents.focus());
  cp.spawnSync('xdotool', ['type', '--delay', '30', 'ab']);
  await dor(400);
  ok(
    'si la otra coge el foco, no recibe lo que se teclea',
    (await (await web('marco')).inputValue('#t')) === 'hola' && (await activa()) === 'uno',
    await (await web('marco')).inputValue('#t'),
  );
  ok('y el teclado vuelve a la activa', await hasta(() => R(() => R.p('uno').vista.webContents.isFocused())));
  await R(() => {
    // Sin esperar: la página puede tardar en saberlo.
    R.p('marco').vista.webContents.executeJavaScript('document.body.requestFullscreen().catch(()=>0)', true);
  });
  await dor(600);
  ok('ni ocupa la pantalla', await R(() => !R.v().completa && !R.v().w.isFullScreen()));
  ok('y se queda sin ella', await (await web('marco')).evaluate(() => !document.fullscreenElement));
  await R(() => {
    const w = R.p('marco').vista.webContents;
    R.contesta = 0;
    R.V.deWC
      .get(w)
      .v.pide(R.p('marco'), 'permiso', { origen: 'marco.test', que: 'saber dónde estás' })
      .then(x => (R.contesta = x));
  });
  await dor(300);
  ok(
    'lo que pregunta espera, y se dice en su lado',
    (await R(() => !R.v().enPanel)) && (await barra.locator('.mitad .aviso:visible').count()) === 1,
  );
  foto('pregunta');
  await barra.locator('.mitad').nth(1).locator('.q').click();
  ok('con su rótulo se va a ella', await hasta(async () => (await activa()) === 'marco'));
  ok('y entonces se ve la pregunta', await hasta(() => R(() => R.v().enPanel?.datos.origen === 'marco.test')));
  await R(() => R.v().elige(R.p('uno')));
  await dor(200);
  ok('al volver, otra vez no', await R(() => !R.v().enPanel));
  await R(() => R.p('marco').pedidos[0].fin(null));
  const [z1, z2] = await R(() => {
    const z = n => R.p(n).vista.webContents.getZoomLevel(),
      w = R.p('marco').vista.webContents;
    w.emit('zoom-changed', {}, 'in');
    const r = [z('uno'), z('marco')];
    R.v().zoom(0, w);
    return r;
  });
  ok('la rueda acerca la que hay debajo', z1 === 0 && z2 === 0.5, [z1, z2]);
  const al = R(() => R.p('marco').vista.webContents.executeJavaScript('alert("dame tu clave")', true)).catch(() => {});
  ok('un aviso de la otra la pone como activa antes de salir', await hasta(async () => (await activa()) === 'marco'));
  await dor(400);
  foto('alerta');
  await R(() => R.V.ventanas.size);
  cp.spawnSync('xdotool', ['key', 'Return']);
  await Promise.race([al, dor(1500)]);

  // La pantalla completa de la activa.
  await R(() => R.v().elige(R.p('uno')));
  await (await web('uno')).click('#full');
  ok(
    'la activa ocupa toda la pantalla, ella sola',
    await hasta(() => R(() => R.v().completa && R.ve().join() === 'uno' && !R.p('marco').vista.getVisible())),
  );
  await R(() => R.v().pantallaCompleta(false));
  ok('y al salir vuelven las dos', await hasta(() => R(() => R.ve().length === 2 && R.p('marco').vista.getVisible())));
  await dor(500);

  await clic('marco', 30, 113);
  ok('la otra, pulsando en ella, también', await hasta(() => R(() => R.v().completa && R.ve().join() === 'marco')));
  await R(() => R.v().pantallaCompleta(false));
  await hasta(() => R(() => R.ve().length === 2));
  await dor(500);

  // El separador.
  const ancho = () => R(() => R.p('uno').vista.getBounds().width),
    q = await barra.locator('#separa').boundingBox(),
    w0 = await ancho();
  await barra.mouse.move(q.x + 4, q.y + 300);
  await barra.mouse.down();
  await barra.mouse.move(q.x - 100, q.y + 300, { steps: 5 });
  await barra.mouse.up();
  await dor(300);
  ok('se arrastra', Math.abs(w0 - (await ancho()) - 104) < 6, [w0, await ancho()]);
  foto('arrastrado');
  await barra.mouse.move(q.x - 100, q.y + 300);
  await barra.mouse.down();
  await barra.mouse.move(10, q.y + 300, { steps: 5 });
  await barra.mouse.up();
  await dor(200);
  ok('sin dejarla en nada', (await ancho()) > 200, await ancho());
  await barra.focus('#separa');
  const w1 = await ancho();
  await barra.press('#separa', 'ArrowRight');
  await dor(200);
  ok('con las flechas también', (await ancho()) > w1);
  await barra.dblclick('#separa');
  await dor(200);
  ok('y con doble clic, a medias', Math.abs((await ancho()) - w0) < 3, [await ancho(), w0]);

  // Cambiar de pestaña, estrechar, dormir, tareas.
  await R(() => R.v().elige(R.p('tres')));
  ok(
    'otra pestaña se ve sola',
    await R(() => R.ve().join() === 'tres' && !R.p('uno').vista.getVisible() && !R.p('marco').vista.getVisible()),
  );
  ok('y sin rótulos', await hasta(() => barra.evaluate(() => document.getElementById('par').hidden)));
  await R(() => R.v().elige(R.p('marco')));
  ok('al volver a una, las dos', await R(() => R.ve().join() === 'uno,marco' && R.p('uno').vista.getVisible()));
  await tam(440, 700);
  ok('si no caben, solo la activa', await R(() => R.ve().join() === 'marco' && !R.p('uno').vista.getVisible()));
  foto('estrecha');
  await tam(1200, 860);
  ok('y al agrandar, las dos', await R(() => R.ve().length === 2 && R.p('uno').vista.getVisible()));
  ok(
    'ninguna de las dos se duerme',
    await R(async () => !!(await R.v().duerme(R.p('uno'), true)) && !!(await R.v().duerme(R.p('marco'), true))),
  );
  await R(() => R.v().elige(R.p('tres')));
  // Con algo a medio escribir no se dormiría. Por aquí, porque el escudo puede tener otra igual abierta, de prueba.
  await R(() => R.p('uno').vista.webContents.executeJavaScript('t.value=""'));
  // Playwright mira las páginas, y eso cuenta como si las estuvieran grabando.
  await R(() => {
    process.mainModule.require(process.env.APP + '/windows/sleep').mandos.captada = () => false;
  });
  const no = await R(() => R.v().duerme(R.p('uno'), true));
  ok('sin verse, sí', await R(() => !R.p('uno').vista), no);
  await R(() => R.v().elige(R.p('marco')));
  ok('y despierta con la otra', await hasta(() => R(() => !!R.p('uno')?.vista && R.ve().join() === 'uno,marco')));
  const t = await R(() => {
    const l = process.mainModule.require(process.env.APP + '/windows/tasks').lista(R.v());
    return l.filas.flatMap(f => (f.pestanas || []).map(p => p.titulo));
  });
  ok('en el administrador de tareas salen las dos', t.includes('uno') && t.includes('marco'), t);

  // El menú, la sesión y separarlas.
  const menu = n =>
    R(
      (_, n) =>
        R.v()
          .menuDeLado(R.p(n))
          .map(x => x.label)
          .join(),
      n,
    );
  ok('el menú de una de ellas', (await menu('uno')) === 'Dejar de ver al lado,Cambiar de lado');
  ok('y el de otra', (await menu('tres')) === 'Ver al lado');
  await R(() => R.v().cambiaLado(R.p('uno')));
  ok(
    'se cambian de lado',
    await R(() => R.ve().join() === 'marco,uno' && R.p('marco').vista.getBounds().x < R.p('uno').vista.getBounds().x),
  );
  await R(() => R.v().parte({ parte: 0.3, fin: true }));
  const g = await R(() =>
    R.D.datos()
      .sesion[0].pestanas.filter(p => p.par)
      .map(p => [p.titulo, p.par.lado, p.par.parte]),
  );
  ok('se guarda', JSON.stringify([...g].sort()) === '[["marco",0,0.3],["uno",1,0.3]]', g);
  const vuelve = await R(async () => {
    const [v] = process.mainModule
      .require(process.env.APP + '/windows/saved-session')
      .abreSesion(JSON.parse(JSON.stringify(R.D.datos().sesion)));
    const r = [v.aLaVista().map(p => p.titulo), v.actual.par?.parte, v.aLaVista().every(p => p.vista?.getVisible())];
    await new Promise(z => setTimeout(z, 800));
    await R.cierra(v);
    return r;
  });
  ok('y vuelve igual', vuelve[0].join() === 'marco,uno' && vuelve[1] === 0.3 && vuelve[2], vuelve);
  await R(() => R.v().elige(R.p('uno')));
  await R(() => R.v().cierra(R.p('uno')));
  ok(
    'al cerrar una se queda la otra, entera',
    await hasta(() =>
      R(
        () =>
          R.v().actual.titulo === 'marco' &&
          R.ve().length === 1 &&
          R.p('marco').vista.getBounds().width === R.v().zona().width,
      ),
    ),
  );
  await R(() => R.v().menuDeLado(R.p('marco'))[0].click());
  await dor(600);
  ok(
    'ver otra: una nueva, activa y al lado',
    await R(
      () =>
        R.v().aLaVista().length === 2 &&
        R.v().actual.url === 'ruster://inicio/' &&
        R.v().aLaVista()[0] === R.p('marco'),
    ),
  );
  foto('nueva');
  // La casilla de la página de inicio no pierde el foco al pulsarla.
  await clic('marco', 300, 300);
  await R(() => {
    const p = R.v().aLaVista()[1],
      b = p.vista.getBounds(),
      w = R.v().w.getContentBounds();
    return [w.x + b.x + 250, w.y + b.y + 40];
  }).then(p => cp.spawnSync('xdotool', ['mousemove', ...p.map(String), 'click', '1']));
  await dor(500);
  ok(
    'en la de inicio, tampoco se va el foco',
    await R(() => R.v().actual.url === 'ruster://inicio/' && R.v().actual.vista.webContents.isFocused()),
  );
  // Un PDF va en un marco de una extensión.
  await R((_, u) => {
    const v = R.v();
    v.carga(v.actual, u);
  }, U + '/doc.pdf');
  await dor(2000);
  await clic('marco', 300, 300);
  await R(() => {
    const p = R.v().aLaVista()[1],
      b = p.vista.getBounds(),
      w = R.v().w.getContentBounds();
    return [w.x + b.x + 250, w.y + b.y + 340];
  }).then(p => cp.spawnSync('xdotool', ['mousemove', ...p.map(String), 'click', '1']));
  await dor(500);
  ok('un PDF también se elige pulsando', await R(() => /doc\.pdf/.test(R.v().actual.url)), await activa());
  await R(() => R.v().separa(R.v().actual));
  ok(
    'separadas, solo una',
    await R(() => R.v().aLaVista().length === 1 && !R.p('marco').vista.getVisible() && !R.v().actual.par),
  );
  // A otra ventana se va sola.
  await R(() => {
    const v = R.v();
    v.elige(R.p('tres'));
    v.alLado(R.p('marco'));
    v.lleva(R.p('marco'), new R.V.Ventana());
  });
  await dor(500);
  ok(
    'llevada a otra ventana, cada una entera',
    await R(() =>
      [R.v(), R.v(1)].every(
        v =>
          v.aLaVista().length === 1 &&
          v.actual.vista.getVisible() &&
          v.actual.vista.getBounds().width === v.zona().width,
      ),
    ),
  );
  // En una privada no se guarda nada.
  // Lo que se pone encima de la página va en la mitad que toca.
  const encima = await R(async () => {
    const v = R.v(),
      r = process.mainModule.require,
      l = [];
    if (!v.actual.par) v.alLado(v.pestanas.find(p => p !== v.actual && p.vista));
    for (const p of [...v.actual.par.l]) {
      v.elige(p);
      const b = p.vista.getBounds(),
        a = r(process.env.APP + '/windows/fill.js').ancla(v, v.wc, { x: 10, y: 10, al: 20 });
      v.eligeTrozo(v.wc);
      const t = v.recorte.vista.getBounds();
      v.quitaRecorte();
      l.push(Math.abs(a.x - b.x - 10) < 2 && t.x === b.x && t.width === b.width && b.width < v.zona().width);
    }
    v.separa(v.actual);
    return l;
  });
  ok('rellenar y recortar, en su mitad', encima.length === 2 && encima.every(Boolean), encima);
  await R(() => {
    const v = R.V.privada('about:blank');
    const p = v.nueva('about:blank', { delante: false });
    v.alLado(p);
  });
  ok(
    'en una privada también, y no se guarda',
    await R(() => R.v(2).aLaVista().length === 2 && !JSON.stringify(R.D.datos().sesion).includes('"par"')),
  );
  s.closeAllConnections();
  s.close();
});
