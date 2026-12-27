// Entrar en una web de la lista con Tor, o de incógnito con MODE=incognito, y buscar después su nombre en todo lo que guarda Ruster. Tor se sustituye por la red local; el resto es lo de verdad.
const fs = require('fs'),
  cp = require('child_process'),
  path = require('path');
const MODO = process.env.MODE || 'tor',
  CON = MODO === 'tor' ? 'con Tor' : 'de incógnito',
  CARPETA = MODO === 'tor' ? 'carpetaTor' : 'carpetaIncognito';
require('./harness')(async ({ a, R, ok, dor, hasta, pag, barra, panel, tam, va, U }) => {
  const S = 'sitio-secreto',
    X = U.replace('localhost', S + '.test'),
    D = process.env.DATA_DIR,
    abre = async () => {
      const p = await va('ruster://ajustes/#acceso-privado');
      await dor(500);
      await p.locator('.tor .f').filter({ hasText: S }).locator('button:has-text("Abrir")').click();
      ok(
        'abre ventana ' + CON,
        (await hasta(() => R(() => R.V.ventanas.size === 2 && !![...R.V.ventanas].at(-1).privada))) &&
          (await R(() => !![...R.V.ventanas].at(-1).tor)) === (MODO === 'tor'),
      );
      return hasta(() => a.windows().findLast(p => !p.isClosed() && p.url().startsWith(X)));
    };
  await R(({ app }) => {
    const r = process.mainModule.require,
      T = r(process.env.APP + '/network/tor.js'),
      P = r(process.env.APP + '/network/proxy.js');
    T.listo = async () => {};
    T.cifrada = () => ''; // Las webs de prueba no tienen https.
    P.aplicaTor = async () => {};
    const e = P.espera;
    P.espera = async s => {
      await Promise.race([e(s), new Promise(r => setTimeout(r, 300))]);
    };
    R.E = r(process.env.APP + '/shield/shield.js');
  });
  const todoTexto = () =>
    R(() => {
      const { listaMayores, ...d } = R.D.datos();
      return JSON.stringify(d);
    });
  await R(
    (_, [x, modo]) => {
      const d = R.D.datos();
      d.mayores = true;
      d.listaMayores = [{ url: x + '/', cat: 'Adultos', modo }];
      d.restaurar = true;
      R.D.guardar();
    },
    [X, MODO],
  );
  await va(U + '/dos');
  await dor(400);
  ok('la normal sí queda en el historial', /localhost/.test(await todoTexto()));
  {
    const p = await va('ruster://ajustes/#busqueda');
    await dor(500);
    const c = p.getByLabel('Carpeta de descargas ' + CON),
      g = async t => {
        await c.fill(t);
        await c.press('Enter');
        await dor(450);
        return p.innerText('#av');
      };
    ok(
      'ruta a medias, no',
      /ruta entera/.test(await g('privado')) && (await R((_, k) => R.D.datos()[k] === '', CARPETA)),
    );
    ok('donde no se puede, no', /no se puede guardar/.test(await g('/proc/nada')));
    ok('oculta, con ~', /Carpeta guardada/.test(await g('~/.oculta/tor')));
    ok('creada solo para su dueño', (fs.statSync(process.env.HOME + '/.oculta/tor').mode & 0o777) === 0o700);
    ok('se ve puesta', (await c.inputValue()) === process.env.HOME + '/.oculta/tor');
  }
  let w = await abre();
  ok('entra en la web', w);
  await dor(600);
  await w.click('#otra');
  await dor(500);
  await w.goBack();
  await dor(400);
  await w.click('#baja');
  await dor(900);
  ok(
    'la descarga sale en su ventana',
    await R(() => {
      const v = [...R.V.ventanas].at(-1);
      return v.enPanel?.datos?.lista?.length === 1;
    }),
  );
  await R(() => {
    const [n] = R.V.ventanas;
    n.cierraPanel();
  });
  await barra.click('#bajar');
  await dor(400);
  ok(
    'y no en la normal',
    await R(() => {
      const [n] = R.V.ventanas;
      return n.enPanel?.tipo === 'descargas' && !n.enPanel.datos.lista.length;
    }),
  );
  let p = await va('ruster://descargas/');
  await dor(400);
  ok('ni en Descargas', !/archivo/.test(await p.innerText('main')));
  const T = process.env.HOME + '/.oculta/tor/',
    N = D + '/bajadas/';
  ok('con Tor va a la oculta', fs.existsSync(T + 'archivo.zip') && !fs.existsSync(N + 'archivo.zip'));
  await R(() => {
    R.fuera = [];
    [...R.V.ventanas].at(-1).abre('descargas', { lista: [] });
  });
  {
    const q = a.windows().filter(p => !p.isClosed() && /panel\.html/.test(p.url()));
    for (const x of q) if (x !== panel) await x.click('button:has-text("Abrir carpeta")').catch(() => {});
  }
  await dor(400);
  ok(
    'Abrir carpeta abre la oculta',
    await R((_, t) => R.fuera.some(x => x[0] === 'openPath' && x[1] + '/' === t), T),
    await R(() => R.fuera),
  );
  {
    const x = await va(U + '/');
    await dor(300);
    await x.click('#baja');
    const t0 = Date.now(),
      esta = await hasta(() => fs.existsSync(N + 'archivo.zip'), 6000);
    ok('sin Tor va a la normal', esta && !fs.existsSync(T + 'archivo (1).zip'), [
      Date.now() - t0,
      fs.readdirSync(T),
      fs.existsSync(N) && fs.readdirSync(N),
      await R(() =>
        process.mainModule.require(process.env.APP + '/main.js').bajadas.map(b => [b.de, b.estado, b.ruta]),
      ),
    ]);
    console.log('· tardó', Date.now() - t0, 'ms');
    const e = f =>
      cp.spawnSync('python3', [
        '-I',
        '-c',
        'import os,sys;print([(a,os.getxattr(sys.argv[1],a)) for a in os.listxattr(sys.argv[1])])',
        f,
      ]).stdout + '';
    ok('el archivo no lleva apuntado de dónde salió', !e(T + 'archivo.zip').includes(S), e(T + 'archivo.zip'));
    await R(() => [...R.V.ventanas][0].cierraPanel());
  }
  await R(() => {
    const v = [...R.V.ventanas].at(-1);
    R.antes = R.E.encendido(v.actual.url);
    R.E.cambiar(v.actual.url, !!v.privada);
    R.luego = R.E.encendido(v.actual.url);
  });
  ok('el escudo se cambia allí', await R(() => R.antes !== R.luego));
  await w.evaluate(() => {
    document.cookie = 'galleta=1;max-age=99999';
    localStorage.x = 'sitio-secreto';
    navigator.geolocation.getCurrentPosition(
      () => {},
      () => {},
    );
  });
  await dor(500);
  ok(
    'nada en los datos con ella abierta',
    !(await todoTexto()).includes(S),
    (await todoTexto()).match(/.{60}sitio-secreto.{40}/)?.[0],
  );
  ok('no se sugiere al escribir', !(await R(() => JSON.stringify(R.D.sugerencias('sitio')))).includes(S));
  p = await va('ruster://historial/');
  await dor(400);
  ok('no sale en Historial', !(await p.innerText('main')).includes(S));
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
  await dor(700);
  ok('cerrada, se olvida el escudo', (await R((_, x) => R.E.encendido(x), X + '/')) === (await R(() => R.antes)));
  ok(
    'y las descargas',
    await R(() => process.mainModule.require(process.env.APP + '/main.js').bajadas.every(b => !b.de)),
  );
  ok('no se puede reabrir', !(await R(() => JSON.stringify([...R.V.ventanas][0].cerradas))).includes(S));
  p = await va('ruster://inicio/');
  await dor(400);
  ok('no sale en la página de inicio', !(await p.innerText('body')).includes(S));
  await va('ruster://ajustes/');
  await dor(500);
  await R(() => {
    R.D.datos().listaMayores = null;
    R.D.guardar();
  });
  await dor(1300);
  await R(({ session }) => session.defaultSession.flushStorageData());
  await dor(500);
  const hay = [];
  let n = 0;
  const mira = d => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const r = path.join(d, f.name);
      if (f.isDirectory()) mira(r);
      else if (f.isFile()) {
        n++;
        try {
          const b = fs.readFileSync(r);
          if (b.includes(S) || b.includes(Buffer.from(S, 'utf16le'))) hay.push(path.relative(D, r));
        } catch {}
      }
    }
  };
  mira(D);
  ok(`nada en el disco`, n > 10 && !hay.length, hay);
  console.log('· archivos mirados', n);
});
