'use strict';
// Ruster: Chromium (Electron) con la ventana, el escudo y las funciones de Ruster.
const {
  app,
  BrowserWindow,
  Menu,
  clipboard,
  desktopCapturer,
  dialog,
  ipcMain,
  protocol,
  session,
  shell,
} = require('electron');
const fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url');
const D = require('./storage/data'),
  E = require('./shield/shield'),
  P = require('./network/proxy'),
  A = require('./windows/appearance'),
  V = require('./windows/window');
const { Ventana, ventanas, deWC, todas, privada, INICIO } = V;
const MAC = process.platform === 'darwin',
  LINUX = process.platform === 'linux',
  WAYLAND = LINUX && process.env.XDG_SESSION_TYPE === 'wayland';

app.setName('Ruster');
// Ante las webs, Chrome a secas y en todas partes. Puesto solo en cada sesión, los «service workers» seguían diciendo Ruster y Electron, y WhatsApp lo echaba.
const COMPLETO = app.userAgentFallback.replace(/ Ruster\/[^ ]+/i, ''),
  CHROME = COMPLETO.replace(/ Electron\/[^ ]+/, '');
app.userAgentFallback = CHROME;
if (process.platform === 'win32') app.setAppUserModelId('com.yuanxrodry.ruster');
app.commandLine.appendSwitch('lang', 'es');
// Los nombres que las webs piden por adelantado se consultan por la conexión normal aunque haya proxy o Tor: medido, y con esto no se piden.
app.commandLine.appendSwitch('blink-settings', 'dnsPrefetchingEnabled=false');
// Con NVIDIA en Linux, cada fotograma de vídeo fallaba al compartirse por memoria de la gráfica y había que repetirlo.
if (LINUX && fs.existsSync('/proc/driver/nvidia'))
  app.commandLine.appendSwitch('disable-gpu-memory-buffer-video-frames');
// Una web como aplicación aparte: `ruster --app=whatsapp`. Tiene su icono, su ventana y sus propias cookies.
// Las de casa van en aplicaciones.json, en la carpeta de datos del usuario.
const pedida = process.argv.find(a => a.startsWith('--app='))?.slice(6),
  leeApps = f => {
    try {
      return JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch {
      return [];
    }
  };
const web = pedida
  ? [
      ...leeApps(path.join(__dirname, 'storage/web-apps.json')),
      ...leeApps(path.join(app.getPath('userData'), 'aplicaciones.json')),
    ].find(a => a.clave === pedida)
  : null;
if (pedida && !web) {
  console.error('No conozco la aplicación', pedida);
  app.exit(1);
}
if (web) {
  web.suya = u => {
    const h = D.huesped(u);
    return web.web.some(w => h === w || h.endsWith('.' + w));
  };
  app.setPath('userData', path.join(app.getPath('userData'), 'aplicaciones', web.clave));
  const id = 'com.yuanxrodry.ruster.' + (web.id || web.nombre.split(' ')[0]);
  if (LINUX) app.setDesktopName?.(id + '.desktop');
  if (process.platform === 'win32') app.setAppUserModelId(id);
}
/// Lo que no es de la aplicación se abre en el navegador.
Ventana.fuera = u => {
  const e = { ...process.env };
  delete e.ELECTRON_RUN_AS_NODE;
  require('child_process')
    .spawn(process.execPath, [...(app.isPackaged ? [] : [app.getAppPath()]), u], {
      detached: true,
      stdio: 'ignore',
      env: e,
    })
    .unref();
};
const B = require('./downloads/media-download'),
  AV = require('./downloads/media-finder'),
  C = require('./claude/browser-control'),
  G = require('./downloads/downloads'),
  O = require('./downloads/torrent'),
  X = require('./shield/broken-site'),
  { paginaDe } = require('./shield/request-page');
Ventana.bajable = (u, todas, p) =>
  todas ? B.posible() && !!D.origen(u) : B.conocida(u) || (B.posible() && AV.lleva(p));
protocol.registerSchemesAsPrivileged([
  { scheme: 'ruster', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  {
    scheme: 'ruster-pieza',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: true },
  },
]);
// Lo que el escudo pone en lugar de lo bloqueado. Una dirección data: la frenaría la política de seguridad de la web, y con ella la web se rompe.
// Los nombres cambian en cada arranque: así una página no puede preguntar por ellos para saber qué navegador es.
const piezas = new Map(),
  nombrePieza = new Map();
const pieza = d => {
  let n = nombrePieza.get(d);
  if (!n) {
    n = require('crypto').randomUUID();
    nombrePieza.set(d, n);
    piezas.set(n, d);
  }
  return `ruster-pieza://${n}/`;
};
function daPieza(r) {
  const d = piezas.get(new URL(r.url).hostname),
    m = d && /^data:([^;,]+);base64,(.*)$/s.exec(d);
  if (!m) return new Response('', { status: 404 });
  const o = r.headers.get('origin');
  return new Response(Buffer.from(m[2], 'base64'), {
    headers: {
      'content-type': m[1] + (/^text|script|json/.test(m[1]) ? '; charset=utf-8' : ''),
      'cache-control': 'no-store',
      'access-control-allow-origin': o || '*',
      ...(o ? { 'access-control-allow-credentials': 'true' } : {}),
      'cross-origin-resource-policy': 'cross-origin',
    },
  });
}
let saliendo = false,
  anterior = [];
Ventana.salir = () => {
  saliendo = true;
  app.quit();
};
Ventana.alQuedarse = () => {
  saliendo = false;
};
/// Lo bajado con Tor y lo bajado de incógnito pueden ir cada uno a su carpeta, si el usuario la ha puesto. `de`: la sesión privada, o nada.
const SUYA = { tor: 'carpetaTor', incognito: 'carpetaIncognito' };
Ventana.carpetaDescargas = de =>
  (de && D.datos()[SUYA[require('./network/tor').es(de) ? 'tor' : 'incognito']]) ||
  D.datos().carpeta ||
  app.getPath('downloads');
const enfocada = () => {
  const w = BrowserWindow.getFocusedWindow();
  return [...ventanas].find(v => v.w === w) || [...ventanas].filter(v => !v.privada && !v.emergente).at(-1);
};

// --- descargas: todo está en descargas.js; aquí, la descarga avanzada ---
/// Busca en la página y va enseñando lo que encuentra: primero lo que se ve en ella y luego lo que saque yt-dlp.
async function avanzada(v) {
  const p = v.actual;
  if (!p || !B.posible() || !D.origen(p.url)) return;
  const u = p.url,
    l = [],
    x = { lista: l, u, p };
  v.busqueda?.corta?.();
  v.busqueda = x;
  v.abre('avanzada', { lista: [], buscando: true });
  const vale = () =>
    !v.w.isDestroyed() && v.busqueda === x && v.abierto?.tipo === 'avanzada' && v.actual === p && p.url === u;
  const pinta = buscando => {
    if (vale()) {
      v.abierto.datos = { lista: AV.paraVer(l), buscando };
      v.muestra();
    }
  };
  const y = AV.deYtdlp(u, v.tor ? require('./network/tor').direccion() : !!v.privada);
  x.corta = y.corta;
  for (const z of await AV.deLaPagina(p).catch(() => [])) AV.suma(l, z);
  pinta(true);
  for (const z of await y.promesa) AV.suma(l, z);
  pinta(false);
}
/// Del panel solo llegan números de fila y formato; las direcciones son las que encontró Ruster.
function bajaElegidos(v, x) {
  const b = v.busqueda,
    m = Math.max(0, x?.calidad | 0),
    k = [128, 192, 256, 320].includes(x?.sonido) ? x.sonido : 320;
  if (!b || !B.posible() || !Array.isArray(x?.filas)) return;
  const ya = new Set(),
    l = [];
  for (const f of x.filas) {
    const z = b.lista[f?.i],
      mp3 = !!f?.mp3,
      id = f?.i + (mp3 ? 'a' : 'v');
    if (z && !ya.has(id)) {
      ya.add(id);
      l.push({
        ...z,
        nombre: z.nombre || AV.paraVer([z])[0].nombre,
        propio: !!z.nombre && !B.conocida(z.url),
        mp3,
        calidad: mp3 ? k : m,
      });
    }
  }
  b.corta?.();
  v.busqueda = null;
  v.cierraPanel();
  if (l.length) G.bajaVarias(v, l);
}
/// Los gestores de archivos instalados, para quien no quiera el del sistema.
let gestores;
const GESTORES = () =>
  (gestores ||= !LINUX
    ? []
    : [
        ...new Map(
          [
            path.join(app.getPath('home'), '.local/share/applications'),
            '/usr/local/share/applications',
            '/usr/share/applications',
            '/var/lib/flatpak/exports/share/applications',
          ]
            .flatMap(c => {
              let l = [];
              try {
                l = fs.readdirSync(c);
              } catch {}
              return l
                .filter(f => f.endsWith('.desktop'))
                .map(f => {
                  try {
                    const t = fs.readFileSync(path.join(c, f), 'utf8').split(/\n\[/)[0],
                      de = k => (new RegExp(`^${k}=(.*)$`, 'm').exec(t) || [])[1] || '';
                    return /inode\/directory/.test(de('MimeType')) &&
                      (/FileManager/.test(de('Categories')) || /^(nemo|caja|thunar|pcmanfm)/i.test(f)) &&
                      de('NoDisplay') !== 'true' &&
                      de('Hidden') !== 'true'
                      ? [f, { id: f, nombre: de('Name\\[es\\]') || de('Name'), ruta: path.join(c, f) }]
                      : null;
                  } catch {
                    return null;
                  }
                })
                .filter(Boolean);
            })
            .reverse(),
        ).values(),
      ].sort((a, b) => a.nombre.localeCompare(b.nombre)));
/// La carpeta de descargas, con el gestor elegido en Ajustes o, si no, con el del sistema.
function abreCarpeta(c = Ventana.carpetaDescargas(), archivo) {
  try {
    D.crea(c);
  } catch {}
  const g = GESTORES().find(x => x.id === D.datos().gestor);
  if (!g) return archivo ? shell.showItemInFolder(archivo) : shell.openPath(c);
  const h = require('child_process').spawn('gio', ['launch', g.ruta, c], { detached: true, stdio: 'ignore' });
  h.on('error', () => shell.openPath(c));
  h.on('exit', n => {
    if (n) shell.openPath(c);
  });
  h.unref();
}

// --- ¿navegador por defecto? Lo pregunta el pollo ---
/// En Windows manda lo que el usuario eligió en Configuración, no lo que apunte el programa: se pregunta quién abre de verdad las webs.
const porDefecto = async () =>
  process.platform !== 'win32'
    ? app.isDefaultProtocolClient('https')
    : app.getApplicationInfoForProtocol('https://').then(
        i => path.normalize(i.path).toLowerCase() === process.execPath.toLowerCase(),
        () => false,
      );
/// Solo si no lo es ya. «Ahora no» lo deja dos semanas; «No volver a preguntar», para siempre. No interrumpe si hay otra cosa abierta.
async function preguntaDefecto() {
  const ya = await porDefecto(),
    d = D.datos(),
    v = [...ventanas].find(x => !x.privada && !x.emergente);
  if (!v || v.abierto || d.defecto < 0 || Date.now() < d.defecto || ya) return;
  v.abre('defecto', { estado: 'pregunta' });
}
async function ponDefecto(v) {
  if (process.platform === 'win32') {
    if (!(await porDefecto())) shell.openExternal('ms-settings:defaultapps?registeredAppUser=Ruster');
  } else for (const k of ['http', 'https']) app.setAsDefaultProtocolClient(k);
  // El pollo solo lo celebra cuando es verdad: en Windows y Mac hay que confirmarlo en el sistema.
  for (let i = 0; i < 40; i++) {
    if (await porDefecto()) {
      if (!v.w.isDestroyed()) v.abre('defecto', { estado: 'feliz' });
      return true;
    }
    if (i === 2 && !v.w.isDestroyed()) v.abre('defecto', { estado: 'falta' });
    await new Promise(r => setTimeout(r, i < 3 ? 300 : 1500));
  }
  return false;
}

// --- permisos ---
const PERMISOS = {
  media: 'usar la cámara o el micrófono',
  camara: 'usar la cámara',
  micro: 'usar el micrófono',
  geolocation: 'saber dónde estás',
  notifications: 'enviarte avisos',
  midi: 'usar tus aparatos MIDI',
  midiSysex: 'usar tus aparatos MIDI',
  'clipboard-read': 'leer lo que has copiado',
  openExternal: 'abrir otra aplicación',
  'window-management': 'colocar ventanas en tus pantallas',
  'idle-detection': 'saber si estás delante',
  'speaker-selection': 'elegir el altavoz',
  hid: 'usar un aparato USB',
  serial: 'usar un puerto serie',
  usb: 'usar un aparato USB',
  fileSystem: 'cambiar archivos tuyos',
};
const LIBRES = [
  'fullscreen',
  'clipboard-sanitized-write',
  'pointerLock',
  'keyboardLock',
  'mediaKeySystem',
  'display-capture',
  'storage-access',
  'top-level-storage-access',
];
const clavePermiso = (o, k, d) =>
  k === 'media'
    ? [...new Set(d.mediaTypes?.length ? d.mediaTypes : [d.mediaType || 'audio'])].map(
        t => `${o}|${t === 'video' ? 'camara' : 'micro'}`,
      )
    : [`${o}|${k}`];
async function permiso(wc, k, d, privadaSes) {
  if (LIBRES.includes(k)) return true;
  const y = deWC.get(wc),
    o = D.origen(d.requestingUrl || d.securityOrigin || wc.getURL());
  if (!y?.p || !o || !PERMISOS[k]) return false;
  const l = clavePermiso(o, k, d),
    g = D.datos().permisos;
  if (k !== 'openExternal') {
    if (l.every(x => g[x])) return true;
    if (l.some(x => g[x] === false)) return false;
  }
  if (k === 'openExternal' && Date.now() - y.p.gesto > 10000) return false;
  const que =
    k === 'media'
      ? l
          .map(x => PERMISOS[x.split('|')[1]].replace('usar ', ''))
          .join(' y ')
          .replace(/^/, 'usar ')
      : PERMISOS[k];
  const r = await y.v.pide(y.p, 'permiso', {
    origen: new URL(o).host,
    que,
    detalle: k === 'openExternal' ? String(d.externalURL || '').slice(0, 120) : '',
    unavez: k === 'openExternal',
  });
  if (r === null) return false;
  if (k !== 'openExternal' && !privadaSes) {
    l.forEach(x => {
      g[x] = !!r;
    });
    D.guardar();
  }
  return !!r;
}

// --- cada sesión: la normal y las privadas ---
const listas = new WeakSet();
function prepara(ses, esPrivada, tor) {
  if (listas.has(ses)) return;
  listas.add(ses);
  (tor ? (P.aplicaTor(ses), P.espera(ses)) : P.aplica(ses)).catch(e => console.error('Proxy:', e.message));
  // A las webs, como cualquier Chromium: WhatsApp echa a quien lleva un nombre que no conoce, y Zara o El Corte Inglés, a Electron.
  // Pero la comprobación de Cloudflare toma por robot a quien lo calla y deja a medias la web que la usa: a ella se le dice (aquí y en preload.js).
  ses.setUserAgent(CHROME, 'es-ES,es,en');
  // Con Tor, ni consultas de nombres por adelantado, ni ubicación, ni otras aplicaciones: todo eso sale por la conexión normal.
  if (tor)
    ses.webRequest.onHeadersReceived((d, sigue) => {
      const h = d.responseHeaders || {};
      for (const k in h) if (/^x-dns-prefetch-control$/i.test(k)) delete h[k];
      h['X-DNS-Prefetch-Control'] = ['off'];
      sigue({ responseHeaders: h });
    });
  if (!MAC) {
    const l = ses.availableSpellCheckerLanguages;
    ses.setSpellCheckerLanguages(['es-ES', 'es', 'en-US'].filter(x => l.includes(x)).slice(0, 2));
  }
  ses.webRequest.onBeforeRequest((d, sigue) => {
    if (d.resourceType === 'mainFrame' || !/^(https?|wss?):/.test(d.url)) return sigue({});
    const y = d.webContents && deWC.get(d.webContents);
    let pagina = '';
    try {
      pagina = d.webContents?.getURL() || d.frame?.top?.url || '';
    } catch {}
    const yendo = y?.p?.yendo;
    pagina = paginaDe(pagina, yendo?.url, d.referrer);
    const q = pagina && E.decide(d.url, pagina, d.resourceType);
    if (!q) {
      if (y?.p && AV.apunta(y.p, d, pagina || y.p.url)) (deWC.get(d.webContents)?.v || y.v).pinta();
      return sigue({});
    }
    if (y?.p) {
      const corta = ['script', 'xhr', 'stylesheet', 'subFrame'].includes(d.resourceType) ? 1 : 0;
      y.p.quitados++;
      y.p.cortados = (y.p.cortados || 0) + corta;
      // Lo de una página que aún no ha llegado se le guarda para cuando llegue.
      if (yendo && D.origen(pagina) === D.origen(yendo.url)) {
        yendo.quitados++;
        yendo.cortados += corta;
      }
      clearTimeout(y.p.relojQ);
      y.p.relojQ = setTimeout(() => (deWC.get(d.webContents)?.v || y.v).pinta(), 200);
    }
    sigue(q === '-' ? { cancel: true } : { redirectURL: pieza(q) });
  });
  ses.webRequest.onBeforeSendHeaders((d, sigue) => {
    d.requestHeaders['Sec-GPC'] = '1';
    if (d.url.startsWith('https://challenges.cloudflare.com/'))
      for (const k in d.requestHeaders) if (/^user-agent$/i.test(k)) d.requestHeaders[k] = COMPLETO;
    sigue({ requestHeaders: d.requestHeaders });
  });
  ses.setPermissionRequestHandler((wc, k, sigue, d) =>
    tor ? sigue(LIBRES.includes(k)) : permiso(wc, k, d, esPrivada).then(sigue, () => sigue(false)),
  );
  ses.setPermissionCheckHandler((wc, k, o, d) => {
    if (LIBRES.includes(k)) return true;
    if (tor) return false;
    const g = D.datos().permisos,
      x = D.origen(o || d.requestingUrl || '');
    return !!x && clavePermiso(x, k, d).every(y => g[y]);
  });
  ses.setDisplayMediaRequestHandler(
    async (r, sigue) => {
      try {
        const wc = require('electron').webContents.fromFrame(r.frame),
          y = deWC.get(wc);
        if (!y?.p) return sigue({});
        // En Wayland elige el propio escritorio; en los demás, una lista con miniaturas.
        const l = await desktopCapturer.getSources({
          types: ['screen', 'window'],
          thumbnailSize: { width: 240, height: 150 },
        });
        if (!l.length) return sigue({});
        const i = WAYLAND
          ? 0
          : await y.v.pide(y.p, 'pantalla', {
              origen: D.huesped(r.securityOrigin),
              lista: l.map(s => ({ nombre: s.name, foto: s.thumbnail.toDataURL() })),
            });
        if (i === null || !l[i]) return sigue({});
        sigue({ video: l[i], ...(r.audioRequested && process.platform === 'win32' ? { audio: 'loopback' } : {}) });
      } catch {
        try {
          sigue({});
        } catch {}
      }
    },
    { useSystemPicker: true },
  );
  ses.on('will-download', G.alBajar);
  ses.protocol.handle('ruster', interna);
  ses.protocol.handle('ruster-pieza', daPieza);
}

// --- páginas internas ---
const PAGINAS = ['historial', 'favoritos', 'descargas', 'claves', 'ajustes'];
function interna(r) {
  const h = new URL(r.url).hostname,
    f = h === 'inicio' ? 'home.html' : h === 'error' ? 'error.html' : PAGINAS.includes(h) ? 'internal.html' : null;
  if (!f || new URL(r.url).pathname !== '/') return new Response('No existe', { status: 404 });
  let t = fs.readFileSync(path.join(__dirname, 'pages', f), 'utf8');
  for (const [k, x] of [
    ['CSS', 'css'],
    ['JS', 'js'],
  ])
    t = t.replace(`/*__FILAS_${k}__*/`, () => fs.readFileSync(path.join(__dirname, 'ui/download-rows.' + x), 'utf8'));
  return new Response(t, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy':
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
const interno = e => {
  const f = e.senderFrame;
  return f && f === e.sender.mainFrame && f.url.startsWith('ruster://') ? deWC.get(e.sender) : null;
};
function leeFavoritos(t) {
  if (t.trimStart().startsWith('{'))
    return (JSON.parse(t).favoritos || []).map(x => ({ url: x.url, titulo: x.titulo }));
  const des = s =>
    s.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]);
  return [...t.matchAll(/<A [^>]*HREF="([^"]+)"[^>]*>(.*?)<\/A>/gi)].map(m => ({
    url: des(m[1]),
    titulo: des(m[2].replace(/<[^>]+>/g, '')),
    icono: (/\sICON="(data:image\/[^"]{20,60000})"/i.exec(m[0]) || [])[1],
  }));
}
/// CSV de contraseñas de Chrome, Firefox o Ruster.
function leeCSV(t) {
  const filas = [];
  let f = [],
    c = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) {
      if (x === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += x;
    } else if (x === '"') q = true;
    else if (x === ',') {
      f.push(c);
      c = '';
    } else if (x === '\n') {
      f.push(c.replace(/\r$/, ''));
      filas.push(f);
      f = [];
      c = '';
    } else c += x;
  }
  if (c || f.length) {
    f.push(c);
    filas.push(f);
  }
  const n = (filas.shift() || []).map(x => x.toLowerCase().trim()),
    i = k => n.findIndex(x => k.includes(x)),
    [a, b, d] = [i(['url', 'web', 'origin']), i(['username', 'usuario']), i(['password', 'contraseña', 'clave'])];
  return a < 0 || d < 0
    ? []
    : filas.map(x => ({ o: D.origen(x[a] || ''), u: x[b] || '', p: x[d] || '' })).filter(x => x.o && x.p);
}
const elige = async (v, title, ext) => {
  const r = await dialog.showOpenDialog(v.w, {
    title,
    filters: [{ name: title, extensions: ext }],
    properties: ['openFile'],
  });
  return r.filePaths[0];
};
const ORDENES = {
  // En una privada no se enseña nada de lo visitado.
  inicio: (_, { v }) => ({
    sitios: v.privada ? [] : D.frecuentes().map(o => ({ url: o + '/', nombre: D.huesped(o), icono: V.iconoDe(o) })),
    anterior: v.privada ? 0 : anterior.length,
    buscador: v.tor ? 'DuckDuckGo' : D.datos().buscador,
  }),
  buscar: (x, { v }) => v.ir(String(x)),
  recuperar: (_, { v }) => {
    const l = anterior;
    anterior = [];
    l.forEach((p, i) => v.nueva(p.url, { delante: !i, dormida: !!i, titulo: p.titulo }));
  },
  /// De una vez, lo que cabe en pantalla, y cuántas hay desde cada fecha.
  historial: x => {
    const q = String(x?.q || '').toLowerCase(),
      l = D.datos().historial.filter(h => !q || (h.titulo + h.url).toLowerCase().includes(q)),
      v = l.filter(h => h.t >= (+x?.desde || 0));
    return {
      lista: v.slice(-Math.min(1e4, Math.max(1, +x?.n || 300))).reverse(),
      total: v.length,
      cuentas: (x?.fechas || []).slice(0, 9).map(f => l.filter(h => h.t >= f).length),
    };
  },
  'historial-quita': x => {
    const d = D.datos();
    d.historial = d.historial.filter(h => !(x.url ? h.url === x.url && h.t === x.t : h.t >= x.desde && h.t < x.hasta));
    D.guardar();
  },
  favoritos: () => D.datos().favoritos.map(f => ({ ...f, icono: V.iconoDe(f.url) })),
  'favoritos-pon': l => {
    D.datos().favoritos = l
      .filter(f => /^(https?|ruster):/.test(f.url))
      .map(f => ({ url: String(f.url), titulo: String(f.titulo) }));
    D.guardar();
    todas();
  },
  descargas: (x, { v }) => G.lista(v),
  bajada: (x, { v }) => G.haceCon(v, x.o, x.id),
  'carpeta-descargas': (x, { v }) => abreCarpeta(Ventana.carpetaDescargas(v.privada)),
  'pega-lista': (x, { v }) => v.abre('lista', { posible: B.posible() }),
  claves: () => ({
    posible: D.claves.posible(),
    lista: D.claves.todas().map(({ o, u }) => ({ o, u })),
    nunca: D.datos().sinClaves,
  }),
  'clave-copia': async (x, { v }) => {
    const { response } = await dialog.showMessageBox(v.w, {
      message: '¿Copiar la contraseña?',
      detail: `${x.o}\n${x.u}\n\nSe borrará del portapapeles en 40 segundos.`,
      buttons: ['Copiar', 'Cancelar'],
      cancelId: 1,
    });
    if (response) return false;
    const p = D.claves.pide(x.o, x.u)?.p;
    if (!p) return false;
    clipboard.writeText(p);
    setTimeout(() => {
      if (clipboard.readText() === p) clipboard.clear();
    }, 40000);
    return true;
  },
  'clave-quita': x => D.claves.quita(x.o, x.u),
  'nunca-quita': x => {
    const d = D.datos();
    d.sinClaves = d.sinClaves.filter(o => o !== x);
    D.guardar();
  },
  'claves-trae': async (_, { v }) => {
    if (!D.claves.posible()) return 'No hay llavero en este equipo';
    const f = await elige(v, 'Archivo de contraseñas', ['csv']);
    if (!f) return;
    const l = leeCSV(fs.readFileSync(f, 'utf8').replace(/^\ufeff/, ''));
    for (const x of l) D.claves.guarda(x.o, x.u, x.p);
    return `Contraseñas añadidas: ${l.length}. Borra ahora ese archivo: cualquiera puede leerlo.`;
  },
  ajustes: () => {
    const {
      barra,
      buscador,
      restaurar,
      inicio,
      carpeta,
      carpetaTor,
      carpetaIncognito,
      preguntar,
      sinEscudo,
      conEscudo,
      permisos,
      claudeManda,
      listasSolas,
      sinCookies,
      patrocinados,
      sinAnunciosMedios,
      gestor,
      proxy,
    } = D.datos();
    return {
      sinAnunciosMedios,
      carpetaTor,
      carpetaIncognito,
      proxy,
      tiposProxy: P.TIPOS,
      gestor,
      gestores: GESTORES().map(({ id, nombre }) => ({ id, nombre })),
      claudeManda,
      listasSolas,
      sinCookies,
      patrocinados,
      listas: E.estadoListas(),
      barra,
      buscador,
      restaurar,
      inicio,
      preguntar,
      sinEscudo,
      conEscudo,
      permisos,
      carpeta: carpeta || app.getPath('downloads'),
      buscadores: Object.keys(D.BUSCADORES),
      predeterminado: app.isDefaultProtocolClient('https'),
      linux: LINUX,
      ruster: fs.existsSync(rutaRuster()),
      version: app.getVersion(),
      chromium: process.versions.chrome,
      nombres: PERMISOS,
    };
  },
  ajuste: x => {
    const d = D.datos();
    if (
      x.k in
      {
        barra: 1,
        restaurar: 1,
        preguntar: 1,
        claudeManda: 1,
        listasSolas: 1,
        sinCookies: 1,
        patrocinados: 1,
        sinAnunciosMedios: 1,
      }
    )
      d[x.k] = !!x.v;
    if (x.k === 'sinCookies') E.actualizar().catch(e => console.error('Listas del escudo:', e.message));
    if (x.k === 'buscador' && D.BUSCADORES[x.v]) d.buscador = x.v;
    if (x.k === 'gestor') d.gestor = GESTORES().some(g => g.id === x.v) ? x.v : '';
    if (x.k === 'inicio') d.inicio = x.v ? D.direccion(String(x.v)) : '';
    D.guardar();
    for (const v of ventanas) v.coloca();
    todas();
  },
  'permiso-quita': k => {
    delete D.datos().permisos[k];
    D.guardar();
  },
  'escudo-quita': o => {
    const d = D.datos();
    d.sinEscudo = d.sinEscudo.filter(x => x !== o);
    d.conEscudo = d.conEscudo.filter(x => x !== o);
    D.guardar();
  },
  proxy: x => P.cambia(x || {}),
  // La lista solo se entrega si el usuario ha dicho que es mayor de edad, y sus webs se abren aparte: sin historial y con Tor.
  mayores: () => {
    const d = D.datos();
    if (d.mayores !== true) return null;
    return { lista: D.mayores(), propia: !!d.listaMayores, orden: d.ordenMayores };
  },
  'mayores-orden': x => {
    D.datos().ordenMayores = x === 'nombre' ? 'nombre' : 'categoria';
    D.guardar();
  },
  /// La lista la cambia el usuario a su gusto; con null vuelve la de Ruster. Devuelve qué está mal, si algo lo está.
  'mayores-pon': x => {
    if (D.datos().mayores !== true) return '';
    const m = new Map();
    for (const y of (x || []).slice(0, 1000)) {
      let u = String(y.url).trim();
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = 'https://' + u;
      if (!D.origen(u) || !/[^.]\.[^.]/.test(new URL(u).hostname))
        return `«${String(y.url).slice(0, 80)}» no es una dirección web`;
      u = new URL(u).href;
      if (!m.has(u))
        m.set(u, {
          url: u,
          modo: y.modo === 'tor' ? 'tor' : 'incognito',
          escudo: y.escudo !== false,
          cat:
            String(y.cat || '')
              .trim()
              .slice(0, 40) || 'Otras',
        });
    }
    D.datos().listaMayores = x && [...m.values()];
    D.olvidaReservadas();
    D.guardar();
    return '';
  },
  'mayores-si': x => {
    D.datos().mayores = x === true;
    D.guardar();
  },
  'abre-lista': u => {
    const x = D.deLista(String(u));
    if (x) V.abreComo(String(u), x.modo);
  },
  iconos: () => A.lista(),
  icono: x => {
    if (A.valido(String(x))) A.pon(String(x));
  },
  'icono-mio': (x, { v }) => A.elige(v.w),
  'listas-ya': async () => {
    try {
      const r = await E.actualizar();
      return r.cambia ? `Listas al día: ${r.cuantas}` : 'Ya estaban al día';
    } catch (e) {
      console.error('Listas del escudo:', e.message);
      return 'No se han podido actualizar. Siguen valiendo las que había.';
    }
  },
  /// Escrita a mano o elegida; vacía, la misma que las demás. Si no existe se crea, y solo la abre su dueño.
  'carpeta-suya': x => {
    const k = SUYA[x?.k];
    if (!k) return { mal: '' };
    let c = String(x.c || '').trim();
    if (!c) {
      D.datos()[k] = '';
      D.guardar();
      return { bien: 'Se usará la carpeta de siempre' };
    }
    c = c.replace(/^~(?=[\\/]|$)/, app.getPath('home'));
    if (!path.isAbsolute(c))
      return { mal: 'Escribe la ruta entera, por ejemplo ' + path.join(app.getPath('home'), '.privado') };
    try {
      c = path.normalize(c);
      D.crea(c, 0o700);
      if (!fs.statSync(c).isDirectory()) throw 0;
      fs.accessSync(c, fs.constants.W_OK);
    } catch {
      return { mal: 'Ahí no se puede guardar' };
    }
    D.datos()[k] = c;
    D.guardar();
    return { bien: 'Carpeta guardada' };
  },
  'carpeta-suya-elige': async (k, { v }) => {
    const r = await dialog.showOpenDialog(v.w, {
      title: k === 'tor' ? 'Carpeta para lo que se baje con Tor' : 'Carpeta para lo que se baje de incógnito',
      defaultPath: D.datos()[SUYA[k]] || Ventana.carpetaDescargas(),
      properties: ['openDirectory', 'createDirectory', 'showHiddenFiles'],
    });
    return r.filePaths[0] || '';
  },
  carpeta: async (_, { v }) => {
    const r = await dialog.showOpenDialog(v.w, {
      defaultPath: Ventana.carpetaDescargas(),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.filePaths[0]) {
      D.datos().carpeta = r.filePaths[0];
      D.guardar();
    }
  },
  predeterminado: (x, { v }) => ponDefecto(v),
  pollo: (x, { v }) => v.abre('defecto', { estado: 'feliz' }),
  'favoritos-trae': async (_, { v }) => {
    const f = await elige(v, 'Archivo de favoritos', ['html', 'htm', 'json']);
    return f && anade(leeFavoritos(fs.readFileSync(f, 'utf8')));
  },
  'favoritos-ruster': () => anade(leeFavoritos(fs.readFileSync(rutaRuster(), 'utf8'))),
  'favoritos-saca': async (_, { v }) => {
    const r = await dialog.showSaveDialog(v.w, { defaultPath: 'favoritos-ruster.html' });
    if (!r.filePath) return;
    const h = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    fs.writeFileSync(
      r.filePath,
      '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Favoritos</TITLE>\n<DL><p>\n' +
        D.datos()
          .favoritos.map(f => `<DT><A HREF="${h(f.url)}">${h(f.titulo)}</A>`)
          .join('\n') +
        '\n</DL><p>\n',
    );
    return 'Favoritos guardados';
  },
  certificado: async (_, { v, p }) => {
    const f = await elige(v, 'Certificado digital', ['p12', 'pfx']);
    if (!f) return;
    const clave = await v.pide(p, 'prompt', {
      origen: 'Certificado digital',
      texto: 'Contraseña del certificado',
      clave: true,
    });
    if (clave === null) return;
    return new Promise(s =>
      app.importCertificate({ certificate: f, password: clave }, r =>
        s(r ? 'No se ha podido instalar. Revisa la contraseña.' : 'Certificado instalado'),
      ),
    );
  },
  borrar: async (x, { v }) => {
    const ses = session.defaultSession;
    if (x.historial) {
      G.borra();
      D.datos().historial = [];
      anterior = [];
      for (const y of ventanas) if (!y.privada) y.cerradas = [];
      D.guardar();
      V.olvidaIconos();
    }
    if (x.cookies) {
      await ses.clearStorageData();
      await ses.clearAuthCache();
    }
    if (x.cache) {
      await ses.clearCache();
      await ses.clearHostResolverCache();
    }
    if (x.permisos) {
      D.datos().permisos = {};
      D.guardar();
    }
    v.avisa('Datos borrados');
  },
  reintenta: (_, { v }) => v.recarga(),
  volver: (_, { v }) => v.atras(),
  confiar: (u, { v, p }) => {
    const h = D.huesped(u);
    if (p.malCertificado === h) {
      Ventana.confiadas.add(h);
      v.carga(p, u);
    }
  },
};
const rutaRuster = () => path.join(app.getPath('home'), '.local/share/ruster/datos.json');
const anade = l => {
  const f = D.datos().favoritos,
    n = l.filter(x => D.origen(x.url) && !f.some(y => y.url === x.url));
  f.push(...n.map(({ url, titulo }) => ({ url, titulo })));
  D.guardar();
  for (const x of l) if (x.icono) V.ponIcono(x.url, x.icono);
  todas();
  V.traeIconos(true);
  return n.length ? `Favoritos añadidos: ${n.length}` : 'No hay favoritos nuevos en ese archivo';
};
ipcMain.handle('pagina', (e, o, x) => {
  const y = interno(e);
  if (y?.p && Object.hasOwn(ORDENES, o)) return ORDENES[o](x, y);
});

// --- lo que piden las webs a través del preload ---
const arriba = e => {
  try {
    return e.sender.getURL();
  } catch {
    return '';
  }
};
ipcMain.handle('visual', (e, x) =>
  X.esEnsayo(e.sender) === 'limpio'
    ? '{"fijos":[],"criba":[],"genericas":false}'
    : E.visual(String(x), arriba(e), e.senderFrame?.url || ''),
);
/// Como en Chrome: una web solo puede cerrar lo que abrió otra web.
ipcMain.on('cierrate', e => {
  const y = deWC.get(e.sender);
  if (y?.p && e.senderFrame === e.sender.mainFrame && (y.p.madre || (y.v.emergente && !y.v.web))) y.v.cierra(y.p);
});
// Con «guion», los retoques para ese marco. Va por aquí porque a un canal sin nadie detrás la página lo esperaría para siempre.
ipcMain.on('con-escudo', (e, x) => {
  let r = false;
  try {
    r = X.esEnsayo(e.sender)
      ? false
      : x === 'medios'
        ? D.datos().sinAnunciosMedios !== false
        : x === 'guion'
          ? E.guion(arriba(e), e.senderFrame?.url || '')
          : E.encendido(arriba(e));
  } catch (f) {
    console.error(f);
  }
  e.returnValue = r;
});
ipcMain.on('prompt', async (e, t, v) => {
  const y = deWC.get(e.sender);
  const r = y?.p
    ? await y.v.pide(y.p, 'prompt', {
        origen: D.huesped(e.senderFrame?.url || ''),
        texto: String(t).slice(0, 2000),
        valor: String(v).slice(0, 2000),
      })
    : null;
  try {
    e.returnValue = r;
  } catch {}
});
ipcMain.handle('clave-pide', (e, u) => {
  const f = e.senderFrame;
  return f && f === e.sender.mainFrame && deWC.get(e.sender)?.p && D.claves.posible()
    ? D.claves.pide(D.origen(f.url), String(u))
    : null;
});
ipcMain.on('clave-usada', async (e, x) => {
  const y = deWC.get(e.sender),
    o = D.origen(e.senderFrame?.url || ''),
    u = String(x.u),
    p = String(x.p);
  if (
    !y?.p ||
    y.v.privada ||
    !o ||
    e.senderFrame !== e.sender.mainFrame ||
    !D.claves.posible() ||
    D.datos().sinClaves.includes(o) ||
    !D.claves.nueva(o, u, p)
  )
    return;
  y.p.pedidos.filter(z => z.tipo === 'guardar-clave').forEach(z => z.fin(null));
  const r = await y.v.pide(
    y.p,
    'guardar-clave',
    { origen: D.huesped(o), usuario: u, cambia: D.claves.de(o).some(z => z.u === u) },
    true,
  );
  if (r === 'guardar') {
    D.claves.guarda(o, u, p);
    y.v.avisa('Contraseña guardada');
  }
  if (r === 'nunca') {
    D.datos().sinClaves.push(o);
    D.guardar();
  }
});

// --- órdenes de la barra y del panel ---
ipcMain.on('interfaz', (e, o, x) => {
  const v = [...ventanas].find(
    v => e.sender === v.w.webContents || e.sender === v.panel.webContents || e.sender === v.banda?.webContents,
  );
  if (!v || e.senderFrame !== e.sender.mainFrame) return;
  const p = v.pestanas.find(p => p.id === (x?.id ?? x)),
    b = v.enPanel;
  ({
    lista: () => v.pintaYa(),
    'panel-listo': () => v.muestra(),
    elige: () => v.elige(p),
    cierra: () => p && v.cierra(p),
    nueva: () => v.nueva(),
    mueve: () => p && v.mueve(p, x.i),
    suelta: () => {
      if (p && v.pestanas.length > 1) v.lleva(p, new Ventana({ privada: v.privada }));
    },
    'menu-pestana': () => p && v.menuPestana(p),
    mudo: () => {
      if (p?.vista) {
        p.mudo = !p.mudo;
        p.vista.webContents.setAudioMuted(p.mudo);
        v.pinta();
      }
    },
    atras: () => v.atras(),
    adelante: () => v.wc?.navigationHistory.goForward(),
    recarga: () => (v.actual?.cargando ? v.wc?.stop() : v.recarga()),
    inicio: () => {
      const i = D.datos().inicio || INICIO;
      v.actual && v.carga(v.actual, i);
    },
    ir: () => v.ir(String(x)),
    escribe: () => {
      if (v.privada) return v.w.webContents.send('panel', []);
      const l = D.sugerencias(String(x.t));
      if (String(x.t).trim()) {
        v.abre('sugerencias', { texto: x.t, lista: l, buscador: D.datos().buscador, x: x.x, w: x.w, i: x.i ?? -1 });
        v.w.webContents.send('panel', [...l.map(y => y.url), String(x.t)]);
      } else v.cierraPanel(['sugerencias']);
    },
    'cierra-sugerencias': () => setTimeout(() => v.cierraPanel(['sugerencias']), 150),
    'elige-sugerencia': () => {
      v.cierraPanel();
      v.ir(String(x));
    },
    escudo: () =>
      v.abierto?.tipo === 'escudo'
        ? v.cierraPanel()
        : v.abre('escudo', {
            host: D.huesped(v.actual?.url || ''),
            si: E.encendido(v.actual?.url || ''),
            quitados: v.actual?.quitados || 0,
            delicada: E.delicada(v.actual?.url || ''),
            vale: !!D.origen(v.actual?.url || ''),
            patrocinados: E.buscador(v.actual?.url || '') ? D.datos().patrocinados === true : null,
            listas: E.estadoListas(),
          }),
    'cambia-escudo': () => {
      if (v.actual) {
        E.cambiar(v.actual.url, !!v.privada);
        v.cierraPanel();
        v.recarga();
      }
    },
    'cambia-patrocinados': () => {
      const d = D.datos();
      d.patrocinados = !d.patrocinados;
      D.guardar();
      v.cierraPanel();
      v.recarga();
    },
    descargas: () => (v.abierto?.tipo === 'descargas' ? v.cierraPanel() : G.ensena(v)),
    'todas-descargas': () => {
      v.cierraPanel();
      v.abreInterna('ruster://descargas/');
    },
    'carpeta-descargas': () => {
      v.cierraPanel();
      abreCarpeta(Ventana.carpetaDescargas(v.privada));
    },
    bajada: () => G.haceCon(v, x.o, x.id),
    lista_enlaces: () => v.abre('lista', { posible: B.posible() }),
    'lista-mira': () => v.alPanel({ mira: G.cuenta(x) }),
    'lista-pega': () => v.alPanel({ pega: G.pega() }),
    'lista-baja': () => {
      v.cierraPanel();
      G.bajaLista(v, x);
    },
    'lista-torrent': () => {
      G.eligeTorrent(v);
    },
    'torrent-carpeta': () => {
      G.carpetaTorrent(v);
    },
    'baja-torrent': () => G.bajaTorrent(v, x),
    'rota-recarga': () => X.arregla(v),
    'rota-no': () => X.deja(v),
    bajar: () => (v.abierto?.tipo === 'bajar' ? v.cierraPanel() : v.abre('bajar', { titulo: v.actual?.titulo || '' })),
    avanzada: () => {
      avanzada(v);
    },
    'baja-elegidos': () => bajaElegidos(v, x),
    'baja-medio': () => {
      const a = v.actual;
      v.cierraPanel();
      if (a && B.posible() && D.origen(a.url)) G.bajaMedio(v, a, { mp3: !!x.mp3, calidad: Math.max(0, x.calidad | 0) });
    },
    favorito: () => v.favorito(),
    claude: () => v.panelClaude(),
    menu: () => v.menuPrincipal(),
    'menu-hace': () => v.menuHace(x),
    'menu-favorito': () => v.menuFavorito(x.i),
    'nueva-en': () => v.porLista(String(x)) || v.nueva(String(x), { delante: false, tras: v.actual }),
    busca: () => {
      if (x.t) v.wc?.findInPage(x.t, { forward: !x.atras, findNext: !x.sigue });
      else {
        v.wc?.stopFindInPage('clearSelection');
        v.alPanel({ encontrado: [0, 0] });
      }
    },
    defecto: () => {
      if (x === 'si') return ponDefecto(v);
      D.datos().defecto = x === 'nunca' ? -1 : Date.now() + 14 * 864e5;
      D.guardar();
      v.cierraPanel();
    },
    cierra_panel: () => {
      if (v.abierto) v.cierraPanel();
      else b?.fin?.(null);
      v.wc?.focus();
    },
    responde: () => {
      if (b?.fin) b.fin(x);
    },
    boton: () => {
      const h = b?.hacer;
      v.abierto = null;
      v.muestra();
      h?.();
    },
    mide: () => {
      v.medida = { w: Math.ceil(+x.w), h: Math.ceil(+x.h), x: x.x };
      v.colocaPanel();
    },
    minimiza: () => v.w.minimize(),
    agranda: () => (v.w.isMaximized() ? v.w.unmaximize() : v.w.maximize()),
    cierra_ventana: () => v.w.close(),
  })[o]?.();
});

// --- avisos que da Chromium ---
const clavesProxy = new Map();
app.on('login', async (e, wc, d, a, sigue) => {
  // La clave del proxy se recuerda hasta cerrar: si no, la pediría cada pestaña. Si la rechaza, se vuelve a preguntar.
  const y = wc && deWC.get(wc),
    k = a.isProxy && `${a.host}:${a.port}`,
    g = k && clavesProxy.get(k),
    id = wc?.id || 0;
  if (g && !g.dada.has(id)) {
    g.dada.add(id);
    setTimeout(() => g.dada.delete(id), 4000);
    e.preventDefault();
    return sigue(g.u, g.p);
  }
  if (!y?.p) return;
  e.preventDefault();
  const r = await y.v.pide(y.p, 'usuario', {
    origen: a.host + (a.isProxy ? ' (proxy)' : ''),
    segura: String(d.url).startsWith('https:'),
  });
  if (r && k) clavesProxy.set(k, { ...r, dada: new Set([id]) });
  r ? sigue(r.u, r.p) : sigue();
});
app.on('select-client-certificate', async (e, wc, url, l, sigue) => {
  e.preventDefault();
  const y = deWC.get(wc);
  if (!y?.p) return sigue();
  const i = await y.v.pide(
    y.p,
    'certificado',
    {
      origen: D.huesped(url) || url,
      lista: l.map(c => ({
        nombre: c.subjectName,
        de: c.issuerName,
        hasta: new Date(c.validExpiry * 1000).toLocaleDateString('es'),
      })),
    },
    true,
  );
  i === null || !l[i] ? sigue() : sigue(l[i]);
});
app.on('certificate-error', (e, wc, url, error, c, sigue, principal) => {
  const h = D.huesped(url),
    y = deWC.get(wc);
  if (Ventana.confiadas.has(h)) {
    e.preventDefault();
    return sigue(true);
  }
  if (principal && y?.p) y.p.malCertificado = h;
  sigue(false);
});

// --- arranque ---
const direcciones = a =>
  a
    .slice(1)
    .filter(
      x => /^(https?|file):/i.test(x) || O.esMagnet(x) || (/\.(html?|pdf|svg|torrent)$/i.test(x) && fs.existsSync(x)),
    )
    .map(x => (/^\w{2,}:|^magnet:/.test(x) ? x : pathToFileURL(path.resolve(x)).href));
/// Cómo se pide que se abra: `ruster`, `ruster --incognito` o `ruster --tor`, con una dirección detrás si se quiere.
const modo = a =>
  a.includes('--tor') ? 'tor' : a.some(x => x === '--incognito' || x === '--privada') ? 'incognito' : '';
const abreModo = (m, l) => {
  const v = V.abreComo(
    l.find(u => !torrente(u)),
    m,
  );
  for (const u of l.filter(u => !torrente(u)).slice(1)) v.nueva(u);
  for (const u of l.filter(torrente)) dejaTorrent(v, u);
  v.w.focus();
  return v;
};
const torrente = u => O.esMagnet(u) || /^file:.*\.torrent$/i.test(u),
  dejaTorrent = (v, u) =>
    setTimeout(() => (O.esMagnet(u) ? G.torrent(v, u) : G.abreTorrent(v, require('url').fileURLToPath(u))), 700);
function abre(l) {
  const tt = l.filter(torrente);
  l = l.filter(u => !torrente(u));
  if (web) {
    const y = [...ventanas][0];
    if (y) {
      if (y.w.isMinimized()) y.w.restore();
      y.w.focus();
      return y;
    }
    const n = new Ventana({ web });
    n.nueva(web.url);
    return n;
  }
  let v = enfocada();
  if (!v || v.privada || v.emergente) v = [...ventanas].find(x => !x.privada && !x.emergente) || new Ventana();
  if (!l.length && !v.pestanas.length) v.nueva(D.datos().inicio || INICIO);
  for (const u of l) v.nueva(u);
  for (const u of tt) dejaTorrent(v, u);
  if (v.w.isMinimized()) v.w.restore();
  v.w.focus();
  return v;
}
/// Los modos, también al pulsar con el botón derecho en el icono: en Linux van en el lanzador, y en Windows y Mac se ponen aquí.
function atajosDelSistema() {
  if (MAC)
    app.dock?.setMenu(
      Menu.buildFromTemplate([
        { label: 'Nueva ventana', click: () => new Ventana().nueva() },
        { label: 'Nueva ventana de incógnito', click: () => privada() },
        { label: 'Nueva ventana con Tor', click: () => V.conTor() },
      ]),
    );
  if (process.platform === 'win32' && app.isPackaged)
    app.setUserTasks(
      [
        ['', 'Nueva ventana'],
        ['--incognito', 'Nueva ventana de incógnito'],
        ['--tor', 'Nueva ventana con Tor'],
      ].map(([a, title]) => ({
        program: process.execPath,
        arguments: a,
        iconPath: process.execPath,
        iconIndex: 0,
        title,
        description: title,
      })),
    );
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_, a, dir) => {
    const l = direcciones(a.map(x => (/^[\w-]+:|^--/.test(x) ? x : path.resolve(dir, x))));
    if (!web && modo(a)) return abreModo(modo(a), l);
    if (!l.length && !web) new Ventana().nueva();
    else abre(l);
  });
  const pendientes = [];
  let listo = false;
  app.on('open-url', (e, u) => {
    e.preventDefault();
    if (/^(https?|magnet):/.test(u)) listo ? abre([u]) : pendientes.push(u);
  });
  app.on('open-file', (e, f) => {
    e.preventDefault();
    const u = pathToFileURL(f).href;
    listo ? abre([u]) : pendientes.push(u);
  });
  app.on('activate', () => {
    if (!ventanas.size) abre([]);
  });
  app.on('window-all-closed', () => {
    if (!MAC || saliendo) app.quit();
  });
  app.on('before-quit', () => {
    saliendo = true;
    D.ya();
    require('./network/tor').para();
    O.para();
  });
  app.whenReady().then(() => {
    V.conecta({
      preparaSesion: prepara,
      abrirDescargas: v => G.bajadas.filter(b => b.de === (v?.privada || null)),
      alCerrarUltima: n => {
        G.alCerrar();
        if (![...ventanas].some(v => v.privada)) E.olvida();
        if (!n && saliendo) app.quit();
      },
    });
    A.aplica();
    E.alAvisar(todas);
    require('./network/tor').alAvisar(todas);
    E.iniciar();
    prepara(session.defaultSession, false);
    if (!web) {
      C.escuchar();
      setTimeout(V.traeIconos, 50);
      if (app.isPackaged) setTimeout(preguntaDefecto, 2500);
    }
    require('electron')
      .components?.whenReady()
      .then(
        () => process.env.RUSTER_DEPURA && console.log('Widevine BIEN'),
        e =>
          console.error(
            'Widevine:',
            e.message,
            (e.errors || []).map(x => `${x.message} ${x.code ?? ''} ${JSON.stringify(x)}`).join('; '),
          ),
      );
    Menu.setApplicationMenu(
      MAC
        ? Menu.buildFromTemplate([
            {
              label: 'Ruster',
              submenu: [
                { label: 'Acerca de Ruster', role: 'about' },
                { type: 'separator' },
                {
                  label: 'Ajustes…',
                  accelerator: 'Cmd+,',
                  registerAccelerator: false,
                  click: () => abre([]).abreInterna('ruster://ajustes/'),
                },
                { type: 'separator' },
                { label: 'Ocultar', role: 'hide' },
                { label: 'Ocultar otros', role: 'hideOthers' },
                { type: 'separator' },
                { label: 'Salir', role: 'quit' },
              ],
            },
            {
              label: 'Archivo',
              submenu: [
                {
                  label: 'Nueva pestaña',
                  accelerator: 'Cmd+T',
                  registerAccelerator: false,
                  click: () => {
                    const v = enfocada();
                    v ? v.nueva() : abre([]);
                  },
                },
                {
                  label: 'Nueva ventana',
                  accelerator: 'Cmd+N',
                  registerAccelerator: !1,
                  click: () => new Ventana().nueva(),
                },
                {
                  label: 'Nueva ventana privada',
                  accelerator: 'Cmd+Shift+N',
                  registerAccelerator: false,
                  click: () => privada(),
                },
              ],
            },
            {
              label: 'Edición',
              submenu: [
                { label: 'Deshacer', role: 'undo' },
                { label: 'Rehacer', role: 'redo' },
                { type: 'separator' },
                { label: 'Cortar', role: 'cut' },
                { label: 'Copiar', role: 'copy' },
                { label: 'Pegar', role: 'paste' },
                { label: 'Seleccionar todo', role: 'selectAll' },
              ],
            },
            { label: 'Ventana', role: 'windowMenu' },
          ])
        : null,
    );
    if (web) return abre([]);
    anterior = D.datos().sesion.filter(p => D.origen(p.url));
    const l = [...pendientes, ...direcciones(process.argv)];
    listo = true;
    G.inicia({ abreCarpeta, enfocada });
    X.inicia({ ua: CHROME, pieza, piezas: s => s.protocol.handle('ruster-pieza', daPieza) });
    atajosDelSistema();
    if (modo(process.argv)) return abreModo(modo(process.argv), l);
    if (D.datos().restaurar && anterior.length && !l.length) {
      const v = new Ventana(),
        s = anterior;
      anterior = [];
      s.forEach((p, i) => v.nueva(p.url, { delante: !i, dormida: !!i, titulo: p.titulo }));
    } else abre(l);
  });
}
module.exports = { bajadas: G.bajadas, preguntaDefecto };
