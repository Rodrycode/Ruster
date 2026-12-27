// La barra, el panel y los menús, en inglés: que no quede nada en español y que lo traducido quepa.
process.env.ALL_LANGUAGES = '1';
process.env.LANGUAGE = 'en_GB:es_ES';
const ESPANOL =
  /[áéíóúñ¿¡«»]|\b(el|la|los|las|de|del|que|para|con|una|sin|en|por|se|su|tu|ya|al|abrir|cerrar|guardar|buscar|bajar|copiar|pegar|nueva|nuevo|ventana|enlace|imagen|dormir|silenciar|ver|salir|datos|privada|dormida|guardado)\b/i;
require('./harness')(async ({ R, ok, dor, hasta, va, mira, foto, tam, caja, barra, panel, TAMS, U }) => {
  const lee = p =>
      p.evaluate(
        () =>
          document.body.innerText +
          [...document.querySelectorAll('[title],[aria-label],[placeholder]')]
            .map(e => `\n${e.title}\n${e.ariaLabel || ''}\n${e.placeholder || ''}`)
            .join(''),
      ),
    enIngles = (n, texto) => {
      const mal = texto.split('\n').filter(l => ESPANOL.test(l) || /[{}]|undefined|null|\[object/.test(l));
      ok(n + ': en inglés', texto.trim() && !mal.length, mal.slice(0, 6));
    };
  await R(() => {
    R.D.datos().historial = [];
    // Los menús del sistema no se pueden leer: se apunta lo que llevan.
    const { Menu } = process.mainModule.require('electron');
    R.menus = [];
    Menu.buildFromTemplate = l => {
      R.menus.push(l);
      return { popup() {} };
    };
  });

  // La barra, en cada estado.
  await va(U + '/');
  await R(() => {
    const wc = [...R.V.ventanas][0].w.webContents,
      { send } = wc;
    R.manda = d => send.call(wc, 'estado', { ...R.estado, ...d });
    wc.send = (c, d) => {
      if (c === 'estado') R.estado = d;
      if (c !== 'estado' || !R.quieta) send.call(wc, c, d);
    };
    [...R.V.ventanas][0].pinta();
    R.quieta = true;
  });
  const grupo = plegado => ({
    grupos: [{ id: 'g', nombre: '', color: '#888', plegado }],
    pestanas: [1, 2].map(id => ({ id, titulo: 'Tab ' + id, grupo: 'g', dibujo: 'globo', fijada: id === 1, par: 've' })),
  });
  for (const [n, d] of Object.entries({
    'de siempre': {},
    'con todo': {
      lectura: 'dentro',
      traducir: 'si',
      cargando: true,
      perfil: { letra: 'W', color: '#888', nombre: 'Work' },
      vpn: { pais: 'Germany', estado: 'listo' },
      luego: 'si',
      favorita: true,
      hecho: 1,
      flotante: 'flota',
      bajar: true,
      escudo: true,
      listas: 'va',
      abierta: true,
      ...grupo(true),
      barra: {
        carpetas: [{ id: 'k', nombre: 'Folder', n: 2 }],
        sueltas: ['incognito', 'tor'].map(modo => ({ titulo: 'Site', url: 'https://a.test/' + modo, modo })),
      },
    },
    'a medias': {
      lectura: 'si',
      traducir: 'va',
      vpn: { pais: 'Germany', estado: '45%' },
      luego: 'no',
      hecho: 3,
      flotante: 'puede',
      escudo: false,
      listas: 'al-dia',
      ...grupo(false),
      extensiones: [],
    },
    'con fallos': {
      vpn: { pais: 'Germany', estado: 'mal' },
      escudo: true,
      listas: 'mal',
      avance: 0.43,
      pestanas: [{ id: 1, titulo: 'Tab', dormida: true, dibujo: 'globo' }],
      par: {
        ...{ x: 0, y: 100, w: 600, h: 300, a: 296, parte: 0.5, min: 220 },
        l: [
          { id: 1, activa: true, sitio: 'one.test', titulo: 'One' },
          { id: 2, sitio: 'two.test', titulo: 'Two', insegura: true, pregunta: true },
        ],
      },
    },
    'tor listo': { tor: 'listo', torPais: 'Germany' },
    'tor sin país': { tor: 'listo' },
    'tor mal': { tor: 'mal' },
    'tor bajando': { tor: 'bajando' },
    'tor conectando': { tor: '45%', avance: -1 },
    'vpn propia': { vpn: { pais: 'Mine', propia: true, estado: 'listo' } },
    'pestañas al lado': { columna: { ancho: 220, contraida: false } },
    'pestañas al lado, contraídas': { columna: { ancho: 48, contraida: true } },
  })) {
    await R((_, d) => R.manda(d), d);
    await dor(150);
    enIngles('barra ' + n, await lee(barra));
    if (d.avance > 0) ok('el porcentaje, a la inglesa', (await barra.innerText('#pc')) === '43%');
    foto('barra-' + n.replace(/\W+/g, '-'));
  }
  await R(() => {
    R.quieta = false;
    [...R.V.ventanas][0].pinta();
  });

  // Los menús.
  const textos = l => l.flatMap(x => [x.label || '', ...(Array.isArray(x.submenu) ? textos(x.submenu) : [])]),
    menu = async (n, abre, x) => {
      await R(() => void (R.menus = []));
      await R(abre, x);
      const l = await hasta(() => R(() => R.menus[0] && JSON.parse(JSON.stringify(R.menus[0]))));
      enIngles('menú ' + n, textos(l || []).join('\n'));
    };
  const PAGINA = { x: 1, y: 1, linkURL: '', srcURL: '', mediaType: 'none', selectionText: '', editFlags: {} };
  for (const [n, c] of Object.entries({
    'de la página': {},
    'de un enlace': { linkURL: 'https://web.test/' },
    'de un correo': { linkURL: 'mailto:ann@web.test' },
    'de una imagen': { mediaType: 'image', srcURL: 'https://web.test/a.png' },
    'de un vídeo': { mediaType: 'video', srcURL: 'https://web.test/a.mp4' },
    'de lo seleccionado': { selectionText: 'hello' },
    'de escribir': { isEditable: true, misspelledWord: 'helo', dictionarySuggestions: ['hello'] },
  }))
    await menu(
      n,
      (_, c) => {
        const v = [...R.V.ventanas][0];
        v.menuPagina(v.actual, c);
      },
      { ...PAGINA, ...c },
    );
  const deLaPestana = () => {
    const v = [...R.V.ventanas][0];
    v.menuPestana(v.actual);
  };
  await R(() => {
    R.otra = [...R.V.ventanas][0].nueva('about:blank', { delante: false });
  });
  await menu('de una pestaña', deLaPestana);
  await menu('de otra pestaña', () => [...R.V.ventanas][0].menuPestana(R.otra));
  await R(() => [...R.V.ventanas][0].alLado(R.otra));
  await dor(600);
  enIngles('barra con dos webs', await lee(barra));
  foto('dos-webs');
  await menu('de una pareja', deLaPestana);
  await R(() => [...R.V.ventanas][0].cierra(R.otra));
  await dor(300);
  for (const clave of [false, true])
    await menu(
      'de una casilla' + (clave ? ' de contraseña' : ''),
      (_, clave) => {
        const v = [...R.V.ventanas][0];
        void v.menuCasilla(clave ? v.panel.webContents : v.w.webContents, {
          ...{ texto: 'https://web.test/', a: 0, b: 5, clave, deshacer: true, rehacer: true },
        });
      },
      clave,
    );
  await R(() => void ([...R.V.ventanas][0].enCasilla = false));
  // Por qué no se duerme una pestaña se enseña tal cual.
  const por = await R(() => {
    const v = [...R.V.ventanas][0];
    return v.duerme(v.actual, true);
  });
  ok('el motivo de no dormir', por === 'you’re looking at it', por);

  // El panel, con datos de mentira.
  const O = 'some-long-address.of-a-company.test',
    PIDE =
      /^(permiso|extension|aparato|claude|clave-ajena|guardar-clave|guardar-direccion|prompt|usuario|certificado|pantalla|.*passkey)$/,
    trad = {
      ...{ de: 'es', a: 'English', nombre: 'Spanish', vale: true, web: 'web.test', deIdioma: '', deWeb: '' },
      idiomas: [{ l: 'es', nombre: 'Spanish' }],
    },
    fila = (id, x) => ({ id, nombre: 'file.zip', texto: '', ...x }),
    FOTO = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="240" height="150"/>',
    tele = { en: 'Living room', dura: 4000, t: 3, cuando: 0 };
  for (const [n, t, d] of [
    ['menú', 'menu-principal'],
    ['perfiles', 'menu-perfiles'],
    ['escudo', 'escudo', { vale: true, si: true, host: O, dominio: O, quitados: 12, patrocinados: false, listas: {} }],
    ['escudo apagado', 'escudo', { vale: true, delicada: true, host: O, dominio: O, listas: { mirado: 1.8e12 } }],
    ['escudo sin quitar', 'escudo', { vale: true, host: O, dominio: O, listas: { ahora: true } }],
    ['escudo interno', 'escudo', {}],
    ['pollo pregunta', 'defecto', { estado: 'pregunta' }],
    ['pollo falta', 'defecto', { estado: 'falta' }],
    ['pollo feliz', 'defecto', { estado: 'feliz' }],
    ['qr', 'qr', { url: 'https://web.test/', nombre: 'web.test' }],
    ['qr larga', 'qr', { url: 'https://web.test/' + 'x'.repeat(5000), nombre: 'web.test' }],
    ['versión', 'version', { version: '1.2.3', dentro: true }],
    ['versión a mano', 'version', { version: '1.2.3' }],
    ['versión lista', 'version', { version: '1.2.3', lista: true }],
    [
      'sugerencias',
      'sugerencias',
      {
        ...{ texto: 'web', buscador: 'Google', w: 600, i: 0, x: 60 },
        lista: [
          { tipo: 'web', titulo: 'Web', url: 'https://web.test/', pestana: 3, quitar: true },
          { tipo: 'busca', texto: 'web' },
          { tipo: 'antes', texto: 'web page', en: 'Wikipedia', quitar: true },
          { tipo: 'ir', texto: 'web.test' },
          { tipo: 'pestana', titulo: 'Web', url: 'https://web.test/2' },
        ],
      },
    ],
    [
      'pestañas',
      'pestanas',
      {
        lista: [
          { id: 1, titulo: 'One', url: 'https://one.test/', dibujo: 'globo', actual: true },
          { id: 2, titulo: 'Two', url: 'https://two.test/', dibujo: 'globo', otra: true, dormida: true },
        ],
      },
    ],
    ['pestañas vacío', 'pestanas', { lista: [] }],
    ['descargas vacío', 'descargas', { lista: [] }],
    [
      'descargas',
      'descargas',
      {
        tanda: { hechas: 1, total: 3, mal: 1, lleva: 0.4 },
        lista: [fila('a', { estado: 'completed' }), fila('b', { estado: 'progressing', avance: 0.5 })],
      },
    ],
    ['lista de enlaces', 'lista', {}],
    ['torrent buscando', 'torrent', { buscando: true, nombre: 'Music' }],
    [
      'torrent',
      'torrent',
      {
        nombre: 'Music',
        tam: 3e9,
        carpeta: '/home',
        archivos: [1, 2].map(i => ({ nombre: `a/${i}.mp3`, tam: 1.5e9 })),
      },
    ],
    ['bajar', 'bajar', { titulo: 'A song' }],
    ['avanzada buscando', 'avanzada', { buscando: true, lista: [] }],
    ['avanzada vacía', 'avanzada', { lista: [] }],
    [
      'avanzada',
      'avanzada',
      {
        lista: [
          { nombre: 'One', de: 'web.test', dura: 75 },
          { nombre: 'Two', de: 'web.test', grupo: 'enlace', sonido: true },
        ],
      },
    ],
    ['guardar', 'guardar', { titulo: 'A page', lista: [{ id: 'x', nombre: 'Work', si: true }] }],
    ['captura', 'captura', {}],
    ['captura mal', 'captura', { paso: 'mal' }],
    ['captura en marcha', 'captura', { paso: 'marcha' }],
    [
      'captura hecha',
      'captura',
      { paso: 'hecha', medidas: '900 × 9000', cuantas: 1, foto: { src: FOTO, width: 240, height: 150 } },
    ],
    [
      'captura en varias',
      'captura',
      { paso: 'hecha', medidas: '900 × 90000', cuantas: 3, foto: { src: FOTO, width: 240, height: 150 } },
    ],
    ['lecturas vacía', 'lecturas', { porLeer: [], leidas: [], esta: true }],
    [
      'lecturas',
      'lecturas',
      {
        porLeer: [{ titulo: 'One', url: 'https://a.test/', web: 'a.test', articulo: true, minutos: 4 }],
        leidas: [{ titulo: 'Two', url: 'https://b.test/', web: 'b.test', leida: true }],
      },
    ],
    ['grupo', 'grupo', { id: 'g', nombre: '', color: '#888', colores: [['#888', 'Slate']] }],
    ['marcador', 'marcador', { url: '', titulo: '', carpeta: '', carpetas: [{ id: 'k', nombre: 'Folder' }] }],
    ['marcador que cambia', 'marcador', { de: 'x', url: 'https://a.test/', titulo: 'A', carpetas: [] }],
    ['estrella', 'marcador', { estrella: true, url: 'https://a.test/', titulo: 'A', carpetas: [] }],
    ['carpeta', 'carpeta', { nombre: '' }],
    ['carpeta que cambia', 'carpeta', { id: 'k', nombre: 'Folder' }],
    ['buscar', 'buscar'],
    [
      'extensiones',
      'extensiones',
      { lista: [true, false].map(fijada => ({ id: 'e' + fijada, nombre: 'Notes', titulo: 'Notes', fijada })) },
    ],
    ['extensión', 'extension', { titulo: 'Add “Notes”?', puede: ['Read tabs'], falta: ['side panel'], boton: 'Add' }],
    ['extensión sin permisos', 'extension', { titulo: 'Add “Notes”?', puede: [], falta: [], boton: 'Add' }],
    ['permiso', 'permiso', { origen: O, que: 'use your camera' }],
    ['permiso una vez', 'permiso', { origen: O, que: 'open another app', unavez: true, detalle: 'zoom' }],
    ...['aviso', 'nada', 'mal', 'conecta'].map(fase => ['tele ' + fase, 'tele', { fase, texto: 'Living room' }]),
    ['tele en marcha', 'tele', { ...tele, fase: 'va', titulo: 'A film', va: true }],
    ['tele en pausa', 'tele', { ...tele, fase: 'va', pausa: true }],
    ['tele busca', 'tele', { buscando: true, teles: [{ nombre: 'Living room' }], videos: ['A', 'B'], elegido: 0 }],
    ['tele ninguna', 'tele', { teles: [] }],
    ...['usb', 'hid', 'serial'].map(tipo => ['aparato ' + tipo, 'aparato', { tipo, origen: O, lista: [] }]),
    ['aparato', 'aparato', { tipo: 'usb', origen: O, lista: [{ id: '1', nombre: 'Board' }] }],
    ['traducir', 'traducir', { ...trad, estado: 'ofrece', pesa: 5e7 }],
    ['traducir hecho', 'traducir', { ...trad, estado: 'si' }],
    ['traducir baja', 'traducir', { ...trad, estado: 'baja', van: 1e6, total: 5e7 }],
    ['traducir sin idioma', 'traducir', { ...trad, vale: false, nombre: '' }],
    ['traducir la misma', 'traducir', { ...trad, vale: false, nombre: 'English' }],
    ['traducción', 'traduccion', { de: 'Spanish', a: 'English', sale: 'Hello' }],
    ['traducción que falta', 'traduccion', { de: 'Spanish', a: 'English', pesa: 5e7 }],
    ['traducción que baja', 'traduccion', { de: 'Spanish', a: 'English', van: 1e6, total: 5e7 }],
    ['traducción sin idioma', 'traduccion', {}],
    ['claude', 'claude', { que: 'send this form', detalle: 'web.test' }],
    ['contraseña ajena', 'clave-ajena', { de: 'bank.test', origen: O }],
    ['guardar clave', 'guardar-clave', { origen: O, usuario: 'ann@web.test' }],
    ['cambiar clave', 'guardar-clave', { origen: O, usuario: 'ann@web.test', cambia: true }],
    ['guardar datos', 'guardar-direccion', { lineas: ['Ann', 'ann@web.test'] }],
    ['cambiar datos', 'guardar-direccion', { cambia: 'Home', lineas: ['Ann'] }],
    ['rellenar', 'rellenar', { que: 'cuentas', x: 60, y: 120, lista: [{ t: 'ann', d: 'web.test', r: 'name, email' }] }],
    ['rellenar datos', 'rellenar', { que: 'datos', x: 60, y: 120, lista: [{ t: 'Home' }] }],
    ['proponer', 'rellenar', { que: 'nueva', x: 60, y: 120, largo: 20, max: 40, simbolos: true, propuesta: 'aB3-x' }],
    ['prompt', 'prompt', { origen: O, texto: 'Name?', valor: '' }],
    ['usuario', 'usuario', { origen: O, segura: false }],
    ['certificado', 'certificado', { origen: O, lista: [{ nombre: 'ANN', de: 'Some CA', hasta: '1/1/2028' }] }],
    ['crear passkey', 'passkey', { origen: O, crea: true, aqui: true }],
    ['passkey', 'passkey', { origen: O, aqui: true }],
    ['passkey sin nada', 'passkey', { origen: O }],
    ['pin nuevo', 'pin-passkey', { origen: O, nuevo: true, crea: true, minimo: 6, error: '' }],
    ['pin', 'pin-passkey', { origen: O, cuenta: 'ann', minimo: 6, error: '' }],
    ['pin espera', 'pin-passkey', { origen: O, cuenta: 'ann', minimo: 6, falta: 75 }],
    ['cuenta passkey', 'cuenta-passkey', { origen: O, lista: ['Ann', 'Bob'].map(nombre => ({ nombre, de: '' })) }],
    ['pantalla', 'pantalla', { origen: O, lista: [{ nombre: 'Window 1', foto: FOTO }] }],
  ])
    for (const [w, h] of [TAMS[0], TAMS.at(-1)]) {
      const primera = w === TAMS[0][0];
      await tam(w, h);
      await R(
        (_, [t, d, pide]) => {
          const v = [...R.V.ventanas][0];
          v.menuCerrado = 0;
          if (t === 'menu-principal') v.menuPrincipal();
          else if (t === 'menu-perfiles') v.menuPerfiles();
          else if (pide) void v.pide(v.actual, t, d);
          else v.abre(t, d);
        },
        [t, d || {}, PIDE.test(t)],
      );
      ok(`sale ${n} ${w}`, await hasta(() => R(() => [...R.V.ventanas][0].panel.getVisible()), 4000));
      await dor(150);
      if (primera) enIngles('panel ' + n, await lee(panel));
      await caja(`${n} ${w}`);
      ok(
        `${n} ${w}: cabe de ancho`,
        await panel.evaluate(() =>
          [...document.querySelectorAll('*')].every(
            e => e.scrollWidth <= e.clientWidth + 1 || !/auto|scroll/.test(getComputedStyle(e).overflowX),
          ),
        ),
      );
      await mira(`${n} ${w}`, panel);
      foto(`panel-${n.replace(/[^\p{L}]+/gu, '-')}-${w}`);
      if (primera && n === 'escudo') {
        await panel.getByText('Delete this site’s data…').click();
        enIngles('panel borrar los datos', await lee(panel));
      }
      if (primera && t === 'lista') {
        await panel.fill('textarea', 'https://a.test/1\nhttps://a.test/1\nhttps://a.test/b.zip\nxx');
        const dice = await hasta(async () => {
          const s = await panel.innerText('.dice');
          return /\d (file|link)/.test(s) && s;
        });
        ok('la cuenta de la lista', dice && !ESPANOL.test(dice), dice);
        await panel.fill('textarea', '');
      }
      if (primera && n === 'pin nuevo') {
        await panel.fill('input', '123');
        await panel.keyboard.press('Enter');
        enIngles('un pin corto', await panel.innerText('.mal'));
        await panel.fill('input', '123456');
        await panel.keyboard.press('Enter');
        enIngles('dos pin distintos', await panel.innerText('.mal'));
      }
      if (primera && t === 'buscar') {
        await panel.fill('input', 'Hola');
        ok('lo encontrado', await hasta(async () => /^\d of \d$/.test(await panel.innerText('#n'))));
        await panel.fill('input', 'zzzz');
        ok('y si no hay', await hasta(async () => (await panel.innerText('#n')) === 'No results'));
      }
      await R(() => {
        const v = [...R.V.ventanas][0];
        v.cierraPanel();
        for (const x of [...v.actual.pedidos]) x.fin(null);
      });
      await dor(80);
    }
});
