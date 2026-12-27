// Perfiles: dos Ruster de verdad abiertos a la vez, cada uno con lo suyo.
const { _electron } = require('playwright-core'),
  fs = require('fs'),
  path = require('path'),
  { spawn } = require('child_process');
const DATOS = process.env.DATA_DIR,
  LINUX = process.platform === 'linux';
/// Abre otro proceso con ese perfil. `a.evaluate` habla con él.
const otro = async (...args) => {
  const a = await _electron.launch({
    executablePath: process.env.ELECTRON,
    args: [
      ...(LINUX ? ['--ozone-platform=x11', '--disable-gpu'] : ['--use-mock-keychain']),
      __dirname + '/launch.js',
      ...args,
    ],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined },
    timeout: 30000,
    colorScheme: null,
  });
  return a;
};
require('./harness')(async ({ R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, va, U, TAMS, TEMA }) => {
  await tam(1200, 860);
  await R(() => {
    const pide = m => process.mainModule.require(process.env.APP + '/' + m);
    R.P = pide('profiles/profiles.js');
    R.K = pide('profiles/channel.js');
    R.N = pide('updates/updates.js');
    R.lanzados = [];
    R.P.mandos.spawn = (exe, a) => (R.lanzados.push(a.slice(1)), { on: () => ({ unref() {} }) });
  });
  const boton = () => barra.locator('#perfil');
  ok('con uno solo no hay botón', await boton().isHidden());
  ok('ni carpeta de perfiles', !fs.existsSync(path.join(DATOS, 'perfiles')));
  ok('ni sale en el título', await R(() => !/·/.test([...R.V.ventanas][0].w.getTitle())));

  // Crear.
  const p = await va('ruster://ajustes/#perfiles');
  await p.locator('main form').waitFor();
  await mira('sin perfiles', p);
  foto('ajustes-sin');
  await p.fill('input[aria-label^="Nombre, por"]', 'Trabajo');
  await p.click('button:has-text("Crear")');
  ok('se ve en la lista', await hasta(async () => (await p.locator('button.per').count()) === 2));
  const id = await R(() => R.P.todos()[1].id);
  ok('se abre solo', (await R(() => R.lanzados.at(-1).join())) === '--perfil=' + id, await R(() => R.lanzados));
  ok('sale el botón, con la inicial', await hasta(async () => (await boton().innerText()) === 'P'));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('ajustes ' + w, p);
    await mira('barra ' + w, barra);
  }
  await tam(1200, 860);
  foto('ajustes');

  // Dos a la vez.
  await R(async ({ session }, u) => {
    await session.defaultSession.cookies.set({
      url: u,
      name: 'cuenta',
      value: 'ana',
      expirationDate: Date.now() / 1000 + 9999,
    });
    R.D.claves.guarda('https://web.test', 'ana', 'secreto-ana');
    R.D.visita(u + '/dos', 'De Ana');
    R.C.pon({ url: u + '/dos', titulo: 'De Ana', a: 'marcadores' });
    R.D.ya();
  }, U);
  const b = await otro('--perfil=' + id),
    B = (f, x) => b.evaluate(f, x);
  await B(({ nativeTheme }, t) => (nativeTheme.themeSource = t), TEMA);
  await hasta(() => B(() => [...R.V.ventanas][0]?.actual), 10000);
  const como = e =>
    e(
      async ({ app, session }, u) => ({
        datos: app.getPath('userData'),
        cookies: (await session.defaultSession.cookies.get({ url: u })).map(c => c.value).join(),
        claves: R.D.claves.todas().length,
        marcadores: R.C.marcadores().length,
        historial: R.D.datos().historial.length,
      }),
      U,
    );
  let x = await como(B);
  ok('su carpeta', x.datos === path.join(DATOS, 'perfiles', id), x);
  ok('empieza vacío', !x.cookies && !x.claves && !x.marcadores && !x.historial, x);
  await B(async ({ session }, u) => {
    await session.defaultSession.cookies.set({
      url: u,
      name: 'cuenta',
      value: 'jefa',
      expirationDate: Date.now() / 1000 + 9999,
    });
    R.D.claves.guarda('https://web.test', 'jefa', 'secreto-jefa');
    R.D.visita(u + '/', 'Del trabajo');
    R.D.ya();
  }, U);
  x = [await como(R), await como(B)];
  ok('dos cuentas de la misma web a la vez', x[0].cookies === 'ana' && x[1].cookies === 'jefa', x);
  ok('cada uno, sus contraseñas', (await R(() => R.D.claves.pide('https://web.test')?.u)) === 'ana');
  ok(
    'y su historial',
    x[0].historial >= 1 &&
      x[1].historial === 1 &&
      (await R(() => !R.D.datos().historial.some(h => h.titulo === 'Del trabajo'))),
  );
  ok(
    'el nombre, en su ventana',
    await hasta(() => B(() => / · Trabajo$/.test([...R.V.ventanas][0].w.getTitle()))),
    await B(() => [...R.V.ventanas][0].w.getTitle()),
  );
  const otraBarra = b.windows().find(w => /toolbar\.html/.test(w.url()));
  ok('y su inicial', await hasta(async () => (await otraBarra.innerText('#perfil')) === 'T'));
  await B(() => [...R.V.ventanas][0].w.setBounds({ x: 180, y: 90, width: 1000, height: 700 }));
  await dor(500);
  foto('dos');
  ok('con su icono', fs.existsSync(path.join(DATOS, 'perfiles', id, 'icono-perfil.png')));
  // Para el texto de Ajustes: el llavero es de la cuenta del equipo, no del perfil.
  const cifrado = await R(({ safeStorage }) => safeStorage.encryptString('hola').toString('base64')),
    leido = await B(({ safeStorage }, t) => {
      try {
        return safeStorage.decryptString(Buffer.from(t, 'base64'));
      } catch {
        return '';
      }
    }, cifrado);
  if (LINUX) ok('comparten la clave del llavero, como dice Ajustes', leido === 'hola', leido);
  ok(
    'lo que se baja para todos, en la misma carpeta',
    await B(() => {
      const T = process.mainModule.require(process.env.APP + '/profiles/profiles.js');
      return T.raiz() === process.env.DATA_DIR;
    }),
  );

  // Claude habla con un solo perfil, y se sabe con cuál.
  if (LINUX) {
    for (const e of [R, B]) await e(() => (R.D.datos().claudeVisto = true));
    const mcp = (...a) =>
      new Promise(si => {
        let t = '';
        const m = spawn(process.execPath, [process.env.APP + '/claude/mcp.js', ...a], {
          stdio: ['pipe', 'pipe', 'ignore'],
        });
        m.stdout.on('data', x => (t += x));
        m.on('close', () => si(t));
        m.stdin.end('{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"pestanas","arguments":{}}}\n');
      });
    const [uno, dos, nadie] = [await mcp(), await mcp('--perfil=' + id), await mcp('--perfil=otro')];
    ok('Claude, sin decir nada, en el principal', /Perfil: «Principal»/.test(uno) && /ajustes/.test(uno), uno);
    ok('y con --perfil, en ese', /Perfil: «Trabajo»/.test(dos) && !/ajustes/.test(dos), dos);
    ok('con uno que no existe, en ninguno', nadie === '', nadie);
  }

  // Los enlaces de fuera.
  await B(({ app }) => app.emit('browser-window-focus'));
  ok('se apunta el último usado', await hasta(() => R((_, id) => R.P.paraEnlaces() === id, id)));
  const suelta = spawn(
    process.env.ELECTRON,
    [...(LINUX ? ['--ozone-platform=x11', '--disable-gpu'] : []), __dirname + '/launch.js', U + '/icono'],
    { stdio: 'ignore', env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined } },
  );
  ok(
    'un enlace de otro programa va a él',
    await hasta(() => B((_, u) => [...R.V.ventanas].some(v => v.pestanas.some(p => p.url === u)), U + '/icono'), 15000),
  );
  ok(
    'y no al principal',
    await R((_, u) => ![...R.V.ventanas].some(v => v.pestanas.some(p => p.url === u)), U + '/icono'),
  );
  suelta.kill();

  // El botón y el menú de la página.
  await va(U + '/');
  await boton().click();
  await hasta(async () => (await panel.locator('.men i').count()) === 2);
  await dor(300);
  await mira('menú', panel);
  foto('menu');
  await panel.getByText('Trabajo', { exact: true }).click();
  ok('cambiar es abrirlo', (await R(() => R.lanzados.at(-1).join())) === '--perfil=' + id);
  const enlace = priv =>
    R(
      ({ Menu }, [u, priv]) => {
        const antes = Menu.buildFromTemplate;
        let m;
        Menu.buildFromTemplate = t => ((m = t), { popup() {} });
        const v = [...R.V.ventanas][0],
          era = v.privada;
        if (priv) v.privada = 'x';
        v.menuPagina(v.actual, { linkURL: u, mediaType: 'none', selectionText: '', editFlags: {}, x: 0, y: 0 });
        v.privada = era;
        Menu.buildFromTemplate = antes;
        const s = m.find(x => x.label === 'Abrir enlace en otro perfil');
        s?.submenu[0].click();
        return s ? R.lanzados.at(-1).join(' ') : '';
      },
      [U + '/dos', priv],
    );
  ok('abrir un enlace en otro', (await enlace(false)) === `--perfil=${id} ${U}/dos`);
  ok('desde una privada no, para no dejar rastro', (await enlace(true)) === '');
  await R(() => {
    R.D.datos().mayores = true;
    R.D.datos().listaMayores = [{ url: 'http://localhost/', modo: 'tor', cat: 'x' }];
  });
  ok('una de la lista privada, en su modo', (await enlace(false)) === `--perfil=${id} --tor ${U}/dos`);
  await R(() => (R.D.datos().listaMayores = null));

  // Una versión nueva: se cierran los demás, y si no se puede instalar, vuelven.
  await R((_, id) => {
    R.id = id;
    R.S = process.mainModule.require(process.env.APP + '/windows/shared.js');
  }, id);
  ok('se sabe que está abierto', (await R(async () => (await R.K.abiertos()).map(x => x.nombre).join())) === 'Trabajo');
  await B((_, u) => [...R.V.ventanas][0].nueva(u + '/dos'), U);
  await dor(500);
  const cierre = new Promise(s => b.process().once('exit', () => s(true))),
    quedan = await R(() => R.K.cierra([R.id], { version: '99.0.0' }));
  ok('se cierra para actualizar', !quedan.length && (await Promise.race([cierre, dor(8000)])), quedan);
  const suyos = JSON.parse(fs.readFileSync(path.join(DATOS, 'perfiles', id, 'datos.json'), 'utf8'));
  ok(
    'con sus pestañas apuntadas para volver',
    suyos.versiones.poniendo?.version === '99.0.0' &&
      suyos.sesion.some(v => v.pestanas.some(p => p.url === U + '/dos')),
    suyos.versiones,
  );
  ok('ya no contesta', (await R(async () => (await R.K.abiertos()).length)) === 0);

  // Cambiarlo y borrarlo.
  const q = await va('ruster://ajustes/#perfiles');
  await q.locator('.campos input[aria-label=Nombre]').nth(1).fill('Oficina');
  await q.locator('.campos input[aria-label=Nombre]').nth(1).press('Tab');
  ok('se le cambia el nombre', await hasta(() => R(() => R.P.todos()[1].nombre === 'Oficina')));
  await q.locator('.signo').nth(1).fill('💼');
  await q.locator('.signo').nth(1).press('Tab');
  ok('y el icono', await hasta(async () => (await q.locator('button.per').nth(1).innerText()) === '💼'));
  const color = await R(() => R.P.todos()[1].color);
  await q.locator('button.per').nth(1).click();
  ok('y el color', await hasta(() => R((_, c) => R.P.todos()[1].color !== c, color)));
  await dor(300);
  foto('cambiado');
  await R(({ dialog }) => {
    dialog.showMessageBox = async (_, o) => ((R.pregunta = o), { response: R.dice });
    R.dice = 1;
  });
  await q.getByText('Borrar', { exact: true }).click();
  ok(
    'pregunta y dice qué se pierde',
    await hasta(() => R(() => /contraseñas.*No se puede recuperar/s.test(R.pregunta?.detail))),
  );
  await dor(300);
  ok('si se dice que no, sigue', fs.existsSync(path.join(DATOS, 'perfiles', id)));
  await R(() => (R.dice = 0));
  await q.getByText('Borrar', { exact: true }).click();
  ok('se borra', await hasta(() => !fs.existsSync(path.join(DATOS, 'perfiles', id))));
  ok('y el botón se va', await hasta(() => boton().isHidden()));
  x = await como(R);
  ok('el principal conserva todo', x.cookies === 'ana' && x.claves === 1 && x.marcadores === 1 && x.historial >= 1, x);
});
