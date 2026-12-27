// Sincronizar: dos perfiles de verdad, abiertos a la vez, con una carpeta común.
const fs = require('fs'),
  path = require('path'),
  otro = require('./second-process');
const DATOS = process.env.DATA_DIR;
require('./harness')(async ({ R, ok, dor, hasta, tam, foto, mira, va, U, TAMS, TEMA }) => {
  await tam(1200, 860);
  const comun = path.join(DATOS, 'comun'),
    dentro = path.join(comun, 'Ruster sincronizado');
  fs.mkdirSync(comun);
  const id = await R(() => {
    const P = process.mainModule.require(process.env.APP + '/profiles/profiles.js');
    P.mandos.spawn = () => ({ on: () => ({ unref() {} }) });
    return P.crea({ nombre: 'Portátil' });
  });
  const b = await otro('--perfil=' + id),
    B = (f, x) => b.evaluate(f, x);
  const prepara = ({ dialog, nativeTheme }, [comun, tema]) => {
    if (tema) nativeTheme.themeSource = tema;
    R.S = process.mainModule.require(process.env.APP + '/sync/sync.js');
    R.preguntas = [];
    R.dice = 0;
    dialog.showOpenDialog = async (_, o) => (R.preguntas.push(o.title), { filePaths: R.nada ? [] : [comun] });
    dialog.showMessageBox = async (_, o) => (R.preguntas.push(o.message + ' ' + o.detail), { response: R.dice });
  };
  await R(prepara, [comun, '']);
  await hasta(() => B(() => [...R.V.ventanas][0]?.actual), 10000);
  await B(prepara, [comun, TEMA]);
  await R((_, u) => {
    R.C.pon({ url: u + '/dos', titulo: 'De la torre', a: 'marcadores' });
    R.C.crea({ nombre: 'Viajes' });
    R.D.claves.guarda('https://web.test', 'ana', 'secreto-ana');
  }, U);
  await B((_, u) => {
    R.C.pon({ url: u + '/icono', titulo: 'Del portátil', a: 'marcadores' });
  }, U);

  // Escondida mientras se mira la otra: taparía las fotos.
  await B(() => [...R.V.ventanas][0].w.hide());

  // Activarlo.
  const p = await va('ruster://ajustes/#sincronizar'),
    boton = (t, q = p) => q.locator('main button', { hasText: t }).first();
  await boton('Elegir carpeta').waitFor();
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('apagado ' + w, p);
  }
  ok(
    'nada suelto',
    await p.evaluate(() =>
      [...document.querySelectorAll('main section')].every(s => [...s.childNodes].every(n => n.nodeType === 1)),
    ),
  );
  await tam(1200, 860);
  foto('apagado');
  await R(() => (R.nada = true));
  await boton('Elegir carpeta').click();
  await dor(300);
  ok('si se cancela, no pasa nada', (await R(() => !R.S.activo())) && !fs.existsSync(dentro));
  await R(() => (R.nada = false));
  await boton('Elegir carpeta').click();
  await p.locator('.palabras').waitFor({ timeout: 15000 });
  const frase = await p.innerText('.palabras');
  ok('da una frase de ocho palabras', /^([a-z]{6} ){7}[a-z]{6}$/.test(frase), frase);
  ok('avisa de que no se recupera', /no se puede recuperar/.test(await p.innerText('.frase')));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('frase ' + w, p);
  }
  await tam(1200, 860);
  foto('frase');
  const archivos = () => fs.readdirSync(dentro).filter(n => n.endsWith('.rus'));
  ok(
    'hay un archivo, y no se lee lo que lleva',
    archivos().length === 1 &&
      !/torre|localhost|ana/i.test(fs.readFileSync(path.join(dentro, archivos()[0]), 'latin1').slice(0, 200)),
  );
  ok(
    'la frase no se guarda a la vista',
    !fs.readFileSync(path.join(DATOS, 'sincronizar.json'), 'utf8').includes(frase.slice(0, 6)),
  );
  await boton('Hecho').click();
  ok('se va al decir que ya está', await hasta(async () => !(await p.locator('.frase').count())));

  // Unir el otro, desde su propia página.
  await B(() => [...R.V.ventanas][0].abreInterna('ruster://ajustes/#sincronizar'));
  let q;
  await hasta(() => (q = b.windows().find(w => w.url().startsWith('ruster://ajustes'))), 8000);
  await q.locator('main form input').waitFor();
  const une = async f => {
    await q.fill('main form input', f);
    await q.locator('main form button').click();
  };
  await une('hola');
  ok('una frase mal escrita se dice', await hasta(async () => /ocho palabras/.test(await q.innerText('#av')), 8000));
  await une(frase.replaceAll(' ', '  ').toUpperCase());
  ok('se une', await hasta(() => B(() => R.S.activo()), 15000));
  const titulos = e =>
    e(() =>
      R.C.marcadores()
        .map(m => m.titulo)
        .sort()
        .join(),
    );
  ok(
    'tiene lo de los dos',
    await hasta(async () => (await titulos(B)) === 'De la torre,Del portátil', 8000),
    await titulos(B),
  );
  ok('y sus columnas', await B(() => R.C.propias().some(c => c.nombre === 'Viajes')));
  ok(
    'el primero lo recibe sin hacer nada',
    await hasta(async () => (await titulos(R)) === 'De la torre,Del portátil', 45000),
    await titulos(R),
  );
  ok('las contraseñas no', await B(() => !R.D.claves.todas().length));

  // Un cambio llega solo.
  await R((_, u) => R.C.titula(u + '/icono', 'Cambiado'), U);
  ok('un cambio llega solo', await hasta(async () => /Cambiado/.test(await titulos(B)), 60000), await titulos(B));
  await R(() => R.S.ponNombre('Torre'));
  await B(() => R.S.ponNombre('Portátil'));
  await R(() => R.S.sincroniza(true));
  await va('about:blank');
  const p2 = await va('ruster://ajustes/#sincronizar');
  ok('se ven los equipos', await hasta(async () => /Portátil/.test(await p2.innerText('main')), 8000));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('encendido ' + w, p2);
  }
  await tam(1200, 860);
  foto('encendido');

  // La carpeta no está.
  fs.renameSync(dentro, dentro + '-');
  await boton('Sincronizar ahora', p2).click();
  ok(
    'si la carpeta no está, se dice',
    await hasta(async () => /La carpeta no está/.test(await p2.innerText('main')), 8000),
  );
  await mira('aviso', p2);
  await dor(400);
  foto('aviso');
  ok('y no se pierde nada', (await titulos(R)) === 'Cambiado,De la torre', await titulos(R));
  fs.renameSync(dentro + '-', dentro);
  await boton('Sincronizar ahora', p2).click();
  ok('y al volver, sigue', await hasta(async () => !/La carpeta no está/.test(await p2.innerText('main')), 8000));

  // Otro quita muchas a la vez: se ofrece devolverlas, y lo de después se queda.
  await B((_, u) => {
    R.C.anade(Array.from({ length: 40 }, (_, i) => ({ url: `${u}/n${i}`, titulo: 'n' + i, carpeta: 'Muchas' })));
    return R.S.sincroniza(true);
  }, U);
  await R(() => R.S.sincroniza(true));
  await B(() => {
    for (let i = 0; i < 40; i++) R.C.quita(R.C.marcadores().find(m => m.titulo === 'n' + i).url, 'marcadores');
    return R.S.sincroniza(true);
  });
  await R(() => R.S.sincroniza(true));
  await boton('Sincronizar ahora', p2).click();
  await boton('Recuperar', p2).waitFor();
  await mira('recuperar', p2);
  await dor(400);
  foto('recuperar');
  await boton('Recuperar', p2).click();
  ok('se recuperan', await hasta(async () => (await titulos(R)).split(',').length === 42, 8000), await titulos(R));
  await R((_, u) => {
    for (let i = 0; i < 40; i++) R.C.quita(`${u}/n${i}`, 'marcadores');
    return R.S.sincroniza(true);
  }, U);
  await B(() => R.S.sincroniza(true));

  // Quitar un equipo, y la frase nueva.
  await R(() => (R.preguntas = []));
  await p2.getByText('Quitar', { exact: true }).click();
  await p2.locator('.palabras').waitFor({ timeout: 15000 });
  const nueva = await p2.innerText('.palabras');
  ok('se explica que no borra lo que ya tenía', await R(() => /se queda en él/.test(R.preguntas[0])));
  ok('da otra frase', nueva !== frase);
  await B(() => R.S.sincroniza(true));
  await B(() => R.S.sincroniza(true));
  ok(
    'el otro sabe que hace falta',
    await B(() => R.S.ficha().avisos.some(a => a.que === 'frase')),
    await B(() => R.S.ficha().avisos),
  );
  await B(() => [...R.V.ventanas][0].actual.vista.webContents.reload());
  await q.locator('main form input').waitFor();
  await B(() => {
    const { w } = [...R.V.ventanas][0];
    w.setBounds({ x: 40, y: 40, width: 1100, height: 760 });
    w.show();
  });
  await dor(500);
  foto('frase-nueva');
  await une(nueva);
  ok(
    'con ella vuelve a entrar',
    await hasta(() => B(() => !R.S.ficha().avisos.length), 15000),
    await B(() => R.S.ficha().avisos),
  );

  // Volver a como estaba.
  await q.locator('main button', { hasText: 'Volver' }).last().click();
  ok('vuelve a como estaba', await hasta(async () => (await titulos(B)) === 'Del portátil', 8000), await titulos(B));
  ok('y deja de sincronizar', await B(() => !R.S.activo()));
  ok('el otro sigue igual', (await titulos(R)) === 'Cambiado,De la torre');
  ok('lo suyo se va de la carpeta', archivos().length === 1, archivos());
  await b.close();

  // Lo último que se toca antes de cerrar también llega.
  const z = await otro('--perfil=' + id),
    Z = (f, x) => z.evaluate(f, x);
  await hasta(() => Z(() => [...R.V.ventanas][0]?.actual), 10000);
  await Z(prepara, [comun, '']);
  ok('se vuelve a unir', (await Z((_, x) => R.S.une(...x), [comun, nueva])) === '');
  const acaba = new Promise(s => z.process().once('exit', () => s(true)));
  await Z(({ app }, u) => {
    R.C.titula(u + '/icono', 'Al cerrar');
    setTimeout(() => app.quit(), 0);
  }, U);
  ok('se cierra sin quedarse esperando', await Promise.race([acaba, dor(8000)]));
  await R(() => R.S.sincroniza(true));
  ok('y se ha guardado', /Al cerrar/.test(await titulos(R)), await titulos(R));
});
