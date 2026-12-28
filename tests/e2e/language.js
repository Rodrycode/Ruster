// Ruster en inglés: la primera vez, un recorrido por lo que ya está traducido, el cambio desde Ajustes y volver a abrirlo.
process.env.ALL_LANGUAGES = '1';
process.env.LANGUAGE = 'en_GB:es_ES';
const { _electron } = require('playwright-core'),
  fs = require('fs'),
  http = require('http'),
  path = require('path'),
  { createHash } = require('crypto');
const DATOS = process.env.DATA_DIR;
require('./harness')(async ({ a, R, ok, dor, hasta, va, mira, foto, tam, barra, TAMS, U }) => {
  const idioma = () => fs.readFileSync(path.join(DATOS, 'idioma'), 'utf8').trim(),
    // Palabras que no pueden salir en una página en inglés. Los nombres de las webs de prueba no las llevan.
    ESPANOL = /[áéíóúñ¿¡]|\b(el|la|los|las|de|del|que|para|con|una|sin|página|abrir)\b/i;
  ok('la primera vez coge el del sistema y lo guarda', idioma() === 'en', idioma());
  ok('la barra, en inglés', (await barra.evaluate(() => document.documentElement.lang)) === 'en');

  let pide;
  const h = http.createServer((q, r) => {
    if (q.url.startsWith('/idiomas')) pide = q.headers['accept-language'];
    if (q.url === '/a.pdf') r.setHeader('content-type', 'application/pdf');
    if (cuerpos[q.url]) return r.end(cuerpos[q.url]);
    r.writeHead(200, { 'content-type': 'text/html' });
    r.end({ '/article': ARTICULO, '/noticia': NOTICIA, '/video': VIDEO }[q.url] || '<title>Idiomas</title>hola');
  });
  // Las piezas de traducir y de los subtítulos, de mentira.
  const cuerpos = { '/v.mp4': fs.readFileSync(path.join(__dirname, '../fixtures/short.mp4')) },
    piezas = {};
  for (const k of ['traductor', 'es-en', 'fr-en', 'en-es', 'oido', 'voz-es', 'voz-en']) {
    const b = Buffer.from(k.repeat(2e5));
    cuerpos['/' + k] = b;
    piezas[k] = [{ n: k, u: 'p:' + k, t: b.length, h: createHash('sha256').update(b).digest('hex') }];
  }
  cuerpos['/a.pdf'] = Buffer.from(
    await R(async ({ BrowserWindow }) => {
      const w = new BrowserWindow({ show: false });
      await w.loadURL('data:text/html,<h1>Bill</h1>');
      const x = (await w.webContents.printToPDF({})).toString('base64');
      w.destroy();
      return x;
    }),
    'base64',
  );
  const NOTICIA =
      '<!doctype html><meta charset=utf-8><html lang=es><title>Noticia</title><p id=uno>El ayuntamiento de la ciudad ha votado las obras de la calle y los vecinos están contentos con esta decisión que se ha tomado.</p>',
    VIDEO =
      '<!doctype html><html lang=en><title>Video</title><video width=640 height=360 loop muted autoplay src=/v.mp4></video>';
  const ARTICULO = `<!doctype html><html lang=en><title>Article</title><article><h1>Article</h1>${'<p>This is a long paragraph about nothing at all, with commas, so that it looks like a real story to anyone. And here comes another sentence.</p>'.repeat(14)}</article></html>`;
  await new Promise(s => h.listen(0, '127.0.0.1', s));
  const coinciden = async (p, primero, n) => {
    const x = await p.evaluate(() => [
      navigator.languages.join(),
      navigator.language,
      Intl.NumberFormat().resolvedOptions().locale,
    ]);
    ok(
      n,
      pide?.replace(/;q=[\d.]+/g, '') === x[0] &&
        x[0].startsWith(primero) &&
        new Set(x[0].split(',')).size === x[0].split(',').length,
      [pide, x],
    );
  };
  await coinciden(
    await va(`http://localhost:${h.address().port}/idiomas`),
    'en-GB',
    'la web ve el mismo idioma en la página y en la cabecera',
  );

  // En incógnito y con Tor, lo mismo: una ventana que dijera otra cosa se distinguiría.
  await R(() => {
    const T = process.mainModule.require(process.env.APP + '/network/tor.js');
    T.listo = async () => {}; // Sin conectar de verdad.
    T.cifrada = () => '';
    process.mainModule.require(process.env.APP + '/network/proxy.js').aplicaTor = async s =>
      s.setProxy({ mode: 'direct' });
  });
  for (const [n, privada] of [
    ['incógnito', 'privada-idioma'],
    ['Tor', 'privada-tor-idioma'],
  ]) {
    const u = `http://localhost:${h.address().port}/idiomas?${privada}`;
    pide = '';
    await R((_, [privada, u]) => void new R.V.Ventana({ privada }).nueva(u), [privada, u]);
    const p = await hasta(() => a.windows().find(x => x.url() === u));
    await hasta(() => pide);
    await coinciden(p, 'en-GB', n + ': el mismo idioma en la página y en la cabecera');
    ok(
      n + ': es esa ventana',
      await R((_, k) => !![...R.V.ventanas].at(-1)[k], privada.includes('tor') ? 'tor' : 'privada'),
    );
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
  }

  // Con algo dentro, para que las páginas no salgan vacías.
  await R((_, U) => {
    const d = R.D.datos();
    for (const n of ['one', 'two', 'three']) d.historial.push({ url: `${U}/${n}`, titulo: n, t: Date.now() });
    R.C.pon({ url: U + '/one', titulo: 'one', a: 'marcadores' });
    // Una descarga de cada clase.
    const G = (R.G = process.mainModule.require(process.env.APP + '/downloads/downloads.js')),
      b = { tanda: 1, de: null, url: U, recibido: 1.5e6, total: 3e6, ritmo: 0 };
    [
      { estado: 'progressing', ritmo: 1e6 },
      { estado: 'progressing', pausada: true },
      { estado: 'progressing', torrent: true, ritmo: 100 },
      { estado: 'progressing', torrent: true, pares: 1 },
      { estado: 'progressing', torrent: true, pares: 1200, ritmo: 1 },
      { estado: 'progressing', espera: true },
      { estado: 'interrupted' },
      { estado: 'cancelled' },
      { estado: 'completed', ruta: process.execPath, t: Date.now() },
      { estado: 'completed', ruta: process.execPath, t: Date.now() - 9e8 },
      { estado: 'completed', ruta: '/gone/file.zip', t: Date.now() },
    ].forEach((x, i) => G.bajadas.push({ ...b, id: 9000 + i, nombre: `file-${i}.zip`, ...x }));
    // Y alguna contraseña.
    R.D.claves.guarda('https://bank.test', 'ann', 'Secret-1');
    R.D.claves.guarda('https://forum.test', '', 'Secret-2');
  }, U);
  const lee = p =>
    p.evaluate(
      () =>
        document.body.innerText +
        [...document.querySelectorAll('[title],[aria-label],[placeholder]')]
          .map(e => `\n${e.title} ${e.ariaLabel || ''} ${e.placeholder || ''}`)
          .join(''),
    );
  const PASADAS = ['inicio', 'historial', 'favoritos', 'descargas', 'claves', 'extensiones', 'tareas'];
  for (const n of PASADAS) {
    const p = await va(`ruster://${n}/`);
    await dor(500);
    ok(n + ': lang', (await p.evaluate(() => document.documentElement.lang)) === 'en');
    const mal = (await lee(p)).split('\n').filter(l => ESPANOL.test(l));
    ok(n + ': todo en inglés', !mal.length, mal.slice(0, 5));
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira(`${n} ${w}`, p);
      foto(`${n}-${w}`);
    }
  }
  await tam(...TAMS[0]);
  const bajadas = await R(() => R.G.lista([...R.V.ventanas][0]).map(x => x.texto));
  ok(
    'las descargas, con los números de aquí',
    bajadas.includes('50% · 1.5 MB of 3.0 MB · 1.0 MB/s · 2 s left') &&
      bajadas.some(x => /· 1,200 connections$/.test(x)),
    bajadas,
  );
  await R(() => R.G.bajadas.splice(0));
  let c = await va('ruster://claves/');
  const deClaves = async n => {
    // En la lista de países hay nombres con tilde también en inglés.
    const paises = await c.locator('select[name=pais] option').allInnerTexts(),
      mal = (await lee(c)).split('\n').filter(l => ESPANOL.test(l) && !paises.includes(l.trim()));
    ok(n + ': en inglés', !mal.length, mal.slice(0, 5));
    await mira(n, c);
    foto(n.replace(/\W+/g, '-'));
  };
  await c.getByRole('button', { name: 'Add…' }).click();
  await c.getByRole('button', { name: 'Generate a strong one' }).click();
  await deClaves('añadir una contraseña');
  // Con passkeys guardadas, de mentira, y sin contestar nada a lo que pregunta.
  await R(() => {
    const L = process.mainModule.require(process.env.APP + '/storage/passkeys.js');
    R.lista = L.lista;
    L.lista = () => [{ id: 'x', rp: 'bank.test', usuario: '', nombre: '', creada: 1, usada: 1 }];
  });
  c = await va('ruster://claves/?p');
  await c.getByText('Passkeys on this computer').waitFor();
  await deClaves('las passkeys');
  await c.getByLabel('New PIN').fill('123');
  await c.getByLabel('Again').fill('123');
  await c.getByRole('button', { name: 'Change PIN' }).click();
  await c.getByText('Use at least').waitFor();
  await R(() => {
    process.mainModule.require(process.env.APP + '/storage/passkeys.js').lista = R.lista;
  });
  // Los datos para rellenar, con una ficha y el formulario.
  await R(() => {
    const F = process.mainModule.require(process.env.APP + '/storage/addresses.js');
    F.pon({ nombre: 'Ann', email: 'ann@web.test', pais: 'GB' });
    F.pon({ nombre: 'Bob', pais: 'US' });
  });
  c = await va('ruster://ajustes/#datos');
  await c.getByRole('button', { name: 'Edit' }).first().click();
  await deClaves('los datos con una ficha');

  // Traducir del español, que en español no se ofrece, y sin que nada diga otra cosa.
  await R(
    (_, [piezas, base, dir]) => {
      const pide = m => process.mainModule.require(process.env.APP + '/' + m);
      R.I = pide('language/translate.js');
      R.S = pide('language/subtitles.js');
      R.PP = pide('profiles/profiles.js');
      const P = pide('language/pieces.js');
      P.mandos.piezas = piezas;
      P.mandos.bases = { p: base };
      R.I.mandos.motor = dir + '/fake-translate-engine.js';
      R.S.mandos.motor = dir + '/fake-voice-engine.js';
    },
    [piezas, `http://localhost:${h.address().port}/`, path.join(__dirname, '../fixtures')],
  );
  c = await va(`http://localhost:${h.address().port}/noticia`);
  const ficha = () => R(() => R.I.ficha([...R.V.ventanas][0], [...R.V.ventanas][0].actual));
  await hasta(async () => (await ficha()).estado === 'ofrece');
  const f = await ficha();
  ok(
    'una página en español se ofrece traducir al inglés',
    f.vale && f.estado === 'ofrece' && f.nombre === 'Spanish' && f.a === 'English',
    f,
  );
  ok('los idiomas, por orden', f.idiomas.map(x => x.nombre).join() === 'French,Spanish', f.idiomas);
  await R(() => {
    const v = [...R.V.ventanas][0];
    R.I.elegida('idiomas', 'es', 'siempre');
    void R.I.empieza(v, v.actual);
  });
  const traducido = () => c.evaluate(() => document.getElementById('uno').textContent);
  ok('y se traduce directo', await hasta(async () => /^El·es-en ayunt/.test(await traducido())), await traducido());
  await va(`http://localhost:${h.address().port}/article`);
  await dor(900);
  ok('una en inglés no se ofrece', !(await ficha()).estado, await ficha());

  // Los subtítulos.
  await va(`http://localhost:${h.address().port}/video`);
  await hasta(() => R(() => R.S.estado([...R.V.ventanas][0].actual) === 'puede'), 8000);
  await R(() => void R.S.cambia([...R.V.ventanas][0]));
  c = await hasta(() => a.windows().find(x => /subtitles\.html/.test(x.url())));
  await hasta(async () => /downloads \d MB/.test(await c.locator('#t').innerText()));
  ok('los subtítulos empiezan por el inglés', (await c.locator('#l').inputValue()) === 'en');
  await deClaves('subtítulos');
  await R(() => R.S.para());
  // El visor de los PDF es de Chromium, con el idioma que se le da al arrancar.
  await va(`http://localhost:${h.address().port}/a.pdf`);
  const visor = await hasta(
    () =>
      R(() => {
        const f = [...R.V.ventanas][0].wc.mainFrame.framesInSubtree.find(x => /^chrome-extension:/.test(x.url));
        return f?.executeJavaScript(
          "document.querySelector('pdf-viewer')?.shadowRoot.querySelector('viewer-toolbar')?.shadowRoot.querySelector('#print')?.title",
        );
      }),
    15000,
  );
  ok('el visor de PDF, en inglés', visor === 'Print', visor);
  await dor(500);
  foto('pdf');
  // Otro perfil, para que Ajustes los enseñe.
  const perfil = await R(() => R.PP.crea({ nombre: 'Work' }));
  ok('el perfil de siempre, con su nombre en inglés', (await R(() => R.PP.todos()[0].nombre)) === 'Main');

  await va('ruster://ajustes/');
  for (const s of [
    'general',
    'aspecto',
    'busqueda',
    'escudo',
    'privacidad',
    'acceso-privado',
    'seguridad',
    'conexion',
    'datos',
    'importar',
    'idiomas',
    'perfiles',
    'sincronizar',
    'acerca',
  ]) {
    const p = await va(`ruster://ajustes/#${s}`);
    await dor(300);
    foto('ajustes-' + s);
    await mira('ajustes ' + s, p);
    // «Español» es como se llama a sí mismo en la lista de idiomas.
    const mal = (await p.innerText('main')).split('\n').filter(l => ESPANOL.test(l) && l.trim() !== 'Español');
    ok(`ajustes ${s}: todo en inglés`, !mal.length, mal.slice(0, 5));
    if (s === 'busqueda') ok('la Wikipedia, la inglesa', /en\.wikipedia\.org/.test(await lee(p)));
  }
  await R((_, id) => R.PP.borra(id), perfil);
  // Sincronizar ya encendido, con todos sus avisos, y lo que pregunta.
  await R(({ dialog }) => {
    const S = process.mainModule.require(process.env.APP + '/sync/sync.js'),
      t = Date.UTC(2026, 0, 5, 12);
    const eran = { ...S },
      { showMessageBox } = dialog;
    R.comoEstaba = () => {
      Object.assign(S, eran);
      dialog.showMessageBox = showMessageBox;
    };
    S.activo = () => true;
    S.ficha = () => ({
      ...{ activo: true, posible: true, carpeta: '/home/ann/Cloud', nombre: 'tower', historial: true, ultima: t },
      ...{ antes: t, borrado: t },
      avisos: [
        'falta',
        'colgada',
        'permiso',
        'lleno',
        'fallo',
        'grande',
        'nuevo',
        'malo',
        'viejo',
        'frase',
        'grupo',
      ].map((que, i) => ({ que, quien: i % 2 ? 'laptop' : '' })),
      equipos: [{ id: 'a', nombre: 'laptop', t }, { id: 'b' }],
    });
    S.frase = () => 'bababa '.repeat(8).trim();
    R.preguntas = [];
    dialog.showMessageBox = async (_, o) => {
      R.preguntas.push([o.message, o.detail, ...o.buttons].join('\n'));
      return { response: o.cancelId };
    };
  });
  c = await va('ruster://ajustes/#sincronizar');
  await c.getByRole('button', { name: 'Sync now' }).waitFor();
  await deClaves('sincronizar encendido');
  for (const n of ['Remove', 'Change', 'Restore', 'Go back', 'Stop']) {
    await c.locator('main').getByRole('button', { name: n, exact: true }).first().click();
    await dor(200);
  }
  await c.getByRole('button', { name: 'View', exact: true }).click();
  await c.locator('.palabras').waitFor();
  await deClaves('sincronizar con la frase');
  c = await va('ruster://claves/');
  await c.getByRole('button', { name: 'Export…' }).click();
  await hasta(() => R(() => R.preguntas.length === 6));
  const preguntas = await R(() => R.preguntas);
  await R(() => R.comoEstaba());
  ok('lo que se pregunta, en inglés', preguntas.length === 6 && !preguntas.some(x => ESPANOL.test(x)), preguntas);
  // Las páginas de aviso, una por cada motivo.
  const FALSA = ['lista', 'dentro', 'letras', 'errata', 'nombre', 'pagina', 'clave', 'semilla', 'orden'].map(
      x => `c=fraude&por=${x}&n=BBVA&r=bbva.es`,
    ),
    AVISOS = [
      ...['caida', -106, -105, -118, -201, -120, -102, -2].map(c => 'c=' + c),
      'c=-102&vpn=tor',
      'c=-102&vpn=de&http=1',
      'c=-20&sin=1',
      'c=-20&sin=2&envio=1',
      ...FALSA,
      'c=fraude&por=lista',
    ];
  await tam(...TAMS[2]);
  for (const x of AVISOS) {
    const p = await va(`ruster://error/?u=https%3A%2F%2Fweb.test%2F&${x}`);
    await hasta(() => p.evaluate(() => document.querySelector('h1').textContent));
    const mal = (await lee(p)).split('\n').filter(l => ESPANOL.test(l));
    ok(`aviso ${x}: en inglés y con lo suyo`, !mal.length && !/[{}]|undefined|null/.test(await lee(p)), await lee(p));
    await mira('aviso ' + x, p);
    foto('aviso-' + x.replace(/\W+/g, '-'));
  }
  // El modo lectura, la barra de voz y elegir un trozo.
  await tam(...TAMS[0]);
  const enIngles = async (n, p) => {
    const mal = p ? (await lee(p)).split('\n').filter(l => ESPANOL.test(l)) : ['no ha salido'];
    ok(
      n + ': en inglés',
      !mal.length && (await p.evaluate(() => document.documentElement.lang)) === 'en',
      mal.slice(0, 5),
    );
    await mira(n, p);
    foto(n);
  };
  await va(`http://localhost:${h.address().port}/article`);
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.eligeTrozo(v.wc);
  });
  await enIngles('trozo', await hasta(() => a.windows().find(x => /capture-area/.test(x.url()))));
  await R(() => [...R.V.ventanas][0].quitaRecorte());
  await R(() => {
    const v = [...R.V.ventanas][0];
    void v.leeEnVoz(v.actual);
  });
  const barraVoz = await hasta(() => a.windows().find(x => /voice-bar/.test(x.url())), 15000);
  await dor(1500);
  await enIngles('voz', barraVoz);
  await R(() => [...R.V.ventanas][0].callaVoz());
  const lectura = a.windows().find(x => x.url().startsWith('ruster://lectura'));
  await lectura.getByRole('button', { name: 'Text and colors' }).click();
  await enIngles('lectura', lectura);

  const p = await va('ruster://ajustes/#general'),
    sel = p.getByLabel('Language', { exact: true });
  ok(
    'se ofrece cada idioma con su nombre',
    (await sel.innerText())
      .split('\n')
      .map(x => x.trim())
      .filter(Boolean)
      .join() === 'Español,English',
  );
  ok('sin cambiarlo, no hay nada que reiniciar', !(await p.getByText('Restart now').count()));
  await sel.selectOption('es');
  await p.getByText('Restart now').waitFor();
  await dor(400);
  foto('ajustes-idioma');
  await mira('ajustes con el cambio pendiente', p);
  ok('se guarda, y hasta reiniciar sigue en inglés', idioma() === 'es' && (await sel.count()) === 1);
  const otro = await R(() => {
    const I = process.mainModule.require(process.env.APP + '/i18n');
    return [I.guarda('xx'), I.guarda('__proto__'), I.guardado()];
  });
  ok('no se puede guardar uno que no hay', !otro[0] && !otro[1] && otro[2] === 'es', otro);

  // Reiniciar, sin cerrar de verdad este: lo que queda guardado se abre en otro.
  const casa = DATOS + '-otra vez',
    // Hasta que el programa no acaba del todo, sigue escribiendo en su carpeta.
    apaga = async x => {
      const fin = new Promise(s => x.process().once('exit', s));
      await x.evaluate(({ app }) => app.exit(0)).catch(() => {});
      await Promise.race([fin, dor(10000)]);
    },
    // rmSync solo repite el borrado de la carpeta, no el de lo que haya aparecido dentro mientras tanto.
    vacia = async () => {
      for (let i = 1; ; i++)
        try {
          fs.rmSync(casa, { recursive: true, force: true });
          return fs.mkdirSync(casa);
        } catch (e) {
          if (i === 20) throw e;
          await dor(200);
        }
    };
  await va(U + '/dos');
  const antes = await R(({ app }) => {
    const S = process.mainModule.require(process.env.APP + '/windows/shared.js');
    S.Ventana.salir = () => (R.sale = true);
    app.relaunch = () => (R.vuelve = process.env.LANGUAGE);
    // En Linux lo abre un guion que espera a que este se cierre.
    process.mainModule.require(process.env.APP + '/updates/install.js').reabre = app.relaunch;
    return app.listenerCount('will-quit');
  });
  const priv = await R(() => {
    const v = [...R.V.ventanas][0];
    new R.V.Ventana({ privada: 'privada-idioma' });
    return v.pestanas.length;
  });
  await R(
    () => void process.mainModule.require(process.env.APP + '/windows/restart.js').reinicia([...R.V.ventanas][0]),
  );
  await hasta(() => R(() => R.sale));
  const dijo = await R(() => R.dialogos.map(x => x[1]));
  ok('con una de incógnito abierta, pregunta antes', dijo.includes('Restart Ruster now?'), dijo);
  const [n, lengua] = await R(({ app }) => {
    const l = app.listeners('will-quit');
    l.at(-1)();
    return [l.length, R.vuelve];
  });
  ok('al salir se vuelve a abrir, ya con el idioma nuevo delante', n === antes + 1 && lengua === 'es_ES:en_GB', [
    antes,
    n,
    lengua,
  ]);
  await R(() => R.D.ya());
  await vacia();
  for (const f of ['datos.json', 'idioma']) fs.copyFileSync(path.join(DATOS, f), path.join(casa, f));
  const b = await _electron.launch({
    executablePath: process.env.ELECTRON,
    args: [
      ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : ['--use-mock-keychain']),
      __dirname + '/launch.js',
    ],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined, DATA_DIR: casa, LANGUAGE: lengua },
    timeout: 20000,
  });
  try {
    const urls = () => b.evaluate(() => [...R.V.ventanas].map(v => [!!v.privada, v.pestanas.map(p => p.url)]));
    await hasta(async () => (await urls())[0]?.[1].length === priv);
    const l = await urls();
    ok(
      'vuelven las pestañas, y la de incógnito no',
      l.length === 1 && !l[0][0] && l[0][1].some(u => u.endsWith('/dos')),
      l,
    );
    const w = await hasta(() => b.windows().find(x => /toolbar\.html/.test(x.url())));
    ok('y en español', (await w.evaluate(() => document.documentElement.lang)) === 'es');
    pide = '';
    await b.evaluate(
      (_, u) => [...R.V.ventanas][0].carga([...R.V.ventanas][0].actual, u),
      `http://localhost:${h.address().port}/idiomas`,
    );
    const q = await hasta(() => b.windows().find(x => x.url().endsWith('/idiomas')));
    await hasta(() => pide);
    await coinciden(q, 'es', 'la web también ve el español, en los dos sitios');
    ok('una sola vez: el siguiente arranque ya no trae las pestañas', !(await b.evaluate(() => R.D.datos().reinicio)));
  } finally {
    await apaga(b);
    h.close();
  }

  // Con el equipo en español, y a quien ya usaba Ruster aunque lo tenga en inglés, le sigue hablando en español.
  for (const [n, lengua, datos] of [
    ['con el equipo en español', 'es_ES:en_GB', ''],
    ['quien ya lo usaba', 'en_GB:es_ES', '{"historial":[]}'],
    ['quien no, con el equipo en inglés', 'en_GB:es_ES', ''],
  ]) {
    await vacia();
    const x = await _electron.launch({
      executablePath: process.env.ELECTRON,
      args: [
        ...(process.platform === 'linux' ? ['--ozone-platform=x11', '--disable-gpu'] : ['--use-mock-keychain']),
        __dirname + '/launch.js',
      ],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined, DATA_DIR: casa, LANGUAGE: lengua, SAVED: datos },
      timeout: 20000,
    });
    try {
      const w = await hasta(() => x.windows().find(y => /toolbar\.html/.test(y.url()))),
        es = n.startsWith('quien no') ? 'en' : 'es';
      ok(`${n}: ${es}`, (await w.evaluate(() => document.documentElement.lang)) === es);
      ok(`${n}: se guarda`, fs.readFileSync(path.join(casa, 'idioma'), 'utf8').trim() === es);
    } finally {
      await apaga(x);
    }
  }
});
