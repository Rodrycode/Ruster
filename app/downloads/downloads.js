'use strict';
// Todo lo que se baja, en una sola lista: archivos, música, vídeo, listas de enlaces y torrents.
const { app, BrowserWindow, Notification, dialog, session, shell } = require('electron'),
  fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  K = require('../storage/clipboard'),
  V = require('../windows/window'),
  B = require('./media-download'),
  AV = require('./media-finder'),
  T = require('./torrent'),
  P = require('../network/proxy'),
  R = require('../network/vpn'),
  { Ventana, ventanas, deWC } = V;
const bajadas = [],
  cola = [];
let _ultimo, // Solo para que la notificación siga viva mientras se ve.
  siguiente = 1,
  enCurso = 0,
  abreCarpeta = () => {},
  enfocada = () => null;
const A_LA_VEZ = 3,
  TOPE = 200,
  EN_PANEL = 60;
const libre = f => {
  const { dir, name, ext } = path.parse(f);
  let r = f;
  for (let n = 1; fs.existsSync(r) || bajadas.some(b => b.ruta === r && b.estado === 'progressing'); n++)
    r = path.join(dir, `${name} (${n})${ext}`);
  return r;
};
const de = v => v?.privada || null,
  viva = b => b.estado === 'progressing',
  seguro = n => String(n || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, '_');

// --- cómo se cuenta ---
const tam = n =>
  (n >= 1e9
    ? (n / 1e9).toFixed(2) + ' GB'
    : n >= 1e6
      ? (n / 1e6).toFixed(1) + ' MB'
      : Math.max(1, Math.round(n / 1e3)) + ' kB'
  ).replace('.', ',');
const queda = s =>
  s < 60
    ? `quedan ${Math.max(1, Math.round(s))} s`
    : s < 3600
      ? `quedan ${Math.round(s / 60)} min`
      : s < 86400
        ? `quedan ${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`
        : '';
const cuando = t => {
  const f = new Date(t),
    h = new Date();
  return f.toDateString() === h.toDateString()
    ? f.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
    : f.toLocaleDateString('es', { day: 'numeric', month: 'short' });
};
const TIPOS = {
  audio: /^(mp3|m4a|flac|ogg|opus|wav|aac|wma)$/,
  video: /^(mp4|mkv|webm|avi|mov|m4v|mpe?g|wmv)$/,
  foto: /^(jpe?g|png|gif|webp|avif|svg|bmp|tiff?|heic)$/,
  zip: /^(zip|rar|7z|gz|xz|bz2|tar|zst|iso|img)$/,
  doc: /^(pdf|docx?|xlsx?|pptx?|od[tsp]|txt|epub|csv|rtf)$/,
  programa: /^(deb|rpm|appimage|exe|msi|dmg|pkg|apk|ipa)$/,
};
const tipoDe = n => {
  const e = path
    .extname(n || '')
    .slice(1)
    .toLowerCase();
  return Object.keys(TIPOS).find(k => TIPOS[k].test(e)) || 'archivo';
};
const lleva = b => b.lleva ?? (b.total > 0 ? Math.min(1, b.recibido / b.total) : null);
function texto(b) {
  if (b.estado === 'completed')
    return b.falta
      ? 'Ya no está en la carpeta'
      : ['Descargado', b.recibido ? tam(b.recibido) : '', b.t ? cuando(b.t) : ''].filter(Boolean).join(' · ');
  if (b.estado === 'cancelled') return 'Cancelada';
  if (!viva(b)) return b.nota || 'Se ha interrumpido';
  if (b.espera) return 'En espera';
  if (b.nota) return b.nota;
  const n = lleva(b);
  if (b.pausada)
    return [
      b.porRed ? `En pausa por ${R.activa() ? 'la VPN' : 'el proxy'}` : 'En pausa',
      n === null ? '' : Math.floor(n * 100) + ' %',
      b.total ? `${tam(b.recibido)} de ${tam(b.total)}` : tam(b.recibido),
    ]
      .filter(Boolean)
      .join(' · ');
  return [
    n === null ? '' : Math.floor(n * 100) + ' %',
    b.total ? `${tam(b.recibido)} de ${tam(b.total)}` : tam(b.recibido),
    b.ritmo ? tam(b.ritmo) + '/s' : '',
    b.ritmo && b.total > b.recibido ? queda((b.total - b.recibido) / b.ritmo) : '',
    b.torrent
      ? b.pares
        ? b.pares === 1
          ? '1 conexión'
          : b.pares + ' conexiones'
        : 'Buscando a quien lo comparta…'
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
/// Si un archivo ya bajado sigue en su sitio. Se mira como mucho cada tres segundos.
const esta = b => {
  if (Date.now() - (b.mirado || 0) > 3000) {
    b.mirado = Date.now();
    b.falta = !fs.existsSync(b.ruta);
  }
  return !b.falta;
};
const paraVer = b => {
  if (b.estado === 'completed') esta(b);
  const tipo = b.torrent ? 'torrent' : b.tipo || tipoDe(b.ruta || b.nombre);
  return {
    id: b.id,
    nombre: b.ruta ? path.basename(b.ruta) : b.nombre,
    url: b.url,
    ruta: b.ruta,
    tipo,
    estado: b.estado,
    recibido: b.recibido,
    total: b.total,
    lleva: viva(b) && !b.sin && !(b.medio && !b.recibido) ? lleva(b) : null,
    pausada: !!b.pausada,
    espera: !!b.espera,
    texto: texto(b),
    medio: !!b.medio,
    falta: !!b.falta,
    pausa: viva(b) && !b.medio && !b.espera,
    otra: !viva(b) && b.estado !== 'completed' && !!b.otra,
    sigue: !!(b.item && b.estado === 'interrupted' && b.item.canResume()),
  };
};
/// Arriba lo que está en marcha, luego lo que espera y debajo lo acabado, lo último primero.
const orden = b => (viva(b) ? (b.espera ? 1 : 0) : 2);
/// Cada ventana ve lo suyo: lo bajado en una privada o con Tor no sale en las normales, y se olvida al cerrarla.
const suyas = v =>
  bajadas
    .filter(b => b.de === de(v))
    .sort((a, b) => orden(a) - orden(b) || (orden(a) < 2 ? a.id - b.id : (b.t || 0) - (a.t || 0) || b.id - a.id));
const lista = v => suyas(v).map(paraVer);
const paraPanel = v => {
  const l = suyas(v),
    va = l.filter(viva),
    t = va.length ? l.filter(b => b.tanda === va[0].tanda) : [];
  return {
    lista: l.slice(0, Math.max(EN_PANEL, va.length + 5)).map(paraVer),
    tanda:
      t.length > 1
        ? {
            total: t.length,
            hechas: t.filter(b => b.estado === 'completed').length,
            mal: t.filter(b => b.estado === 'interrupted').length,
            lleva: Math.max(0, Ventana.avance(v) || 0),
          }
        : null,
  };
};

/// Lo que llevan entre todas las que están en marcha, para el botón de la barra: de 0 a 1, -1 si aún no se sabe, o null si no hay ninguna.
/// Cuentan también las ya terminadas de la misma tanda, para que no vaya hacia atrás al acabar una.
Ventana.avance = v => {
  const l = bajadas.filter(b => b.de === de(v)),
    va = l.filter(viva);
  if (!va.length) return null;
  if (va.every(b => b.pausada)) return null;
  const t = l.filter(b => b.tanda === va[0].tanda && (viva(b) || b.estado === 'completed'));
  if (
    va.length === t.length &&
    va.every(b => (b.lleva == null && !(b.total > 0)) || (b.medio && !b.recibido) || b.espera)
  )
    return -1;
  return Math.min(1, t.reduce((n, b) => n + (b.estado === 'completed' ? 1 : lleva(b) || 0), 0) / t.length);
};
/// ¿Está bajando algo esa pestaña?
Ventana.bajando = p => bajadas.some(b => b.pestana === p.id && viva(b));
const tanda = d => bajadas.find(b => b.de === d && viva(b))?.tanda || siguiente;
let reloj;
const avisa = () => {
  reloj ||= setTimeout(() => {
    reloj = null;
    V.todas();
    for (const v of ventanas) {
      if (v.abierto?.tipo === 'descargas') {
        v.abierto.datos = paraPanel(v);
        v.alPanel({ tipo: 'descargas', datos: v.abierto.datos });
      }
      for (const p of v.pestanas)
        if (p.url.startsWith('ruster://descargas/')) p.vista?.webContents.send('pagina', { descargas: lista(v) });
    }
  }, 250);
};
const ensena = v => {
  if (!v || v.w.isDestroyed()) return;
  v.hecho = 0;
  v.abre('descargas', paraPanel(v));
  v.pinta();
};
const crea = (v, x) => {
  const b = {
    tanda: tanda(de(v)),
    id: siguiente++,
    de: de(v),
    estado: 'progressing',
    recibido: 0,
    total: 0,
    ritmo: 0,
    ...x,
  };
  bajadas.push(b);
  return b;
};
const suVentana = b => {
  const l = [...ventanas].filter(v => v.privada === b.de && !v.emergente);
  return l.find(v => v.w.isFocused()) || l.at(-1);
};

/// Terminada, bien o mal. Con el panel cerrado, el botón de la barra lo enseña hasta que se mire.
function acaba(b, x) {
  Object.assign(b, { ritmo: 0, espera: false, pausada: false, item: null, t: Date.now(), nota: '' }, x);
  guarda();
  const v = suVentana(b),
    bien = b.estado === 'completed',
    quedan = bajadas.some(y => y.tanda === b.tanda && y.de === b.de && viva(y)),
    l = bajadas.filter(
      y => y.tanda === b.tanda && y.de === b.de && (y.estado === 'completed' || y.estado === 'interrupted'),
    );
  if (bien && v && v.abierto?.tipo !== 'descargas') v.hecho = (v.hecho || 0) + 1;
  if (!quedan && b.estado !== 'cancelled' && l.length) {
    const n = l.filter(y => y.estado === 'completed').length,
      uno = l.length === 1,
      t = uno
        ? bien
          ? 'Descargado: ' + path.basename(b.ruta)
          : b.nota || 'No se ha podido descargar ' + b.nombre
        : n === l.length
          ? `Descargado todo: ${n} archivos`
          : `Descargados ${n} de ${l.length}`,
      donde = l.findLast(y => y.estado === 'completed');
    if (v && v.abierto?.tipo !== 'descargas')
      v.avisa(t, donde && { texto: uno ? 'Abrir' : 'Ver', hacer: () => (uno ? shell.openPath(b.ruta) : ensena(v)) });
    // Con Ruster detrás de otra ventana, lo dice el sistema. De lo privado no se dice nada fuera de Ruster.
    if (!b.de && donde && !BrowserWindow.getFocusedWindow() && Notification.isSupported()) {
      const n = (_ultimo = new Notification({
        title: uno ? 'Descarga terminada' : 'Descargas terminadas',
        body: uno ? path.basename(donde.ruta) : t,
      }));
      n.on('click', () => {
        const v = suVentana(b);
        if (v) {
          v.w.show();
          ensena(v);
        }
      });
      n.show();
    }
  }
  avisa();
}
/// Lo acabado se recuerda, salvo lo privado y lo de las webs reservadas.
function guarda() {
  D.datos().descargas = bajadas
    .filter(
      b => !b.de && b.estado === 'completed' && b.ruta && !D.reservada(b.url || '') && !D.reservada(b.referer || ''),
    )
    .sort((a, b) => a.t - b.t)
    .slice(-TOPE)
    .map(b => ({
      nombre: path.basename(b.ruta),
      ruta: b.ruta,
      url: String(b.url || '').slice(0, 2000),
      tipo: b.torrent ? 'torrent' : b.tipo,
      tam: b.recibido,
      t: b.t,
    }));
  D.guardar();
}

// --- archivos corrientes ---
/// Lo que pide una extensión: con el nombre que ella diga y, si quiere, preguntando dónde.
const pedidas = [];
const pide = x => {
  pedidas.push(x);
  setTimeout(() => pedidas.includes(x) && pedidas.splice(pedidas.indexOf(x), 1), 30e3).unref();
};
function alBajar(_, item, wc) {
  const ses = item.getSession?.() || wc?.session,
    url = item.getURL(),
    i = pedidas.findIndex(x => x.url === url || x.url === item.getURLChain?.()[0]),
    suyo = i < 0 ? null : pedidas.splice(i, 1)[0],
    nombre = seguro(suyo?.nombre || item.getFilename()) || 'descarga';
  const suya = [...ventanas].find(x => x.ses === ses),
    dd = !ses || ses === session.defaultSession ? null : suya?.privada || 'privada';
  const v = deWC.get(wc)?.v || suya || (dd ? null : enfocada()),
    p = deWC.get(wc)?.p,
    pide = wc?.session.rusterPreguntar || suyo?.preguntar;
  if (wc) wc.session.rusterPreguntar = null;
  // La pestaña que solo se abrió para bajar algo se quita.
  const sobra = () => {
    if (p && !wc.getURL() && v.pestanas.length > 1) setTimeout(() => v.cierra(p), 300);
  };
  // Un .torrent no se guarda: se abre para elegir. Con «Guardar enlace como…» sí, y con Tor también.
  if (
    !pide &&
    !v?.tor &&
    (/\.torrent$/i.test(nombre) || item.getMimeType() === 'application/x-bittorrent') &&
    item.getTotalBytes() < 3e7
  ) {
    const f = path.join(app.getPath('temp'), `ruster-${process.pid}-${siguiente++}.torrent`);
    item.setSavePath(f);
    sobra();
    return item.once('done', (_, s) => {
      let b;
      try {
        b = fs.readFileSync(f);
      } catch {}
      fs.rmSync(f, { force: true });
      if (s === 'completed' && b) torrent(v, b, { url });
      else v?.avisa('No se ha podido abrir ese torrent');
    });
  }
  const b = {
    tanda: tanda(dd),
    id: siguiente++,
    de: dd,
    nombre,
    url,
    item,
    estado: 'progressing',
    recibido: 0,
    total: item.getTotalBytes(),
    ritmo: 0,
    referer: p?.url,
    pestana: p?.id,
  };
  bajadas.push(b);
  b.otra = () => {
    const s = suVentana(b)?.ses || (dd ? null : session.defaultSession);
    if (s) {
      quita(b);
      s.downloadURL(url);
    }
  };
  const destino = path.join(Ventana.carpetaDescargas(dd), nombre),
    pregunta = D.datos().preguntar || pide;
  if (pregunta) item.setSaveDialogOptions({ defaultPath: destino, title: 'Guardar como' });
  else {
    try {
      D.crea(path.dirname(destino));
    } catch {}
    b.ruta = libre(destino);
    item.setSavePath(b.ruta);
  }
  item.on('updated', (_, s) => {
    b.estado = s;
    b.recibido = item.getReceivedBytes();
    b.total = item.getTotalBytes();
    b.pausada = item.isPaused();
    b.ritmo = b.pausada ? 0 : item.getCurrentBytesPerSecond?.() || ritmo(b);
    b.ruta ||= item.getSavePath();
    avisa();
  });
  item.once('done', (_, s) =>
    acaba(b, {
      estado: s,
      ruta: item.getSavePath() || b.ruta,
      recibido: item.getReceivedBytes(),
      nota: s === 'interrupted' ? 'Se ha cortado la conexión' : '',
      item: s === 'interrupted' ? item : null,
    }),
  );
  if (!pregunta && v && !v.abierto) ensena(v);
  sobra();
  avisa();
}
/// El motor de Windows 7 no dice la velocidad: se saca de lo que va llegando.
const ritmo = b => {
  const t = Date.now(),
    m = b.medida;
  if (!m || t - m.t > 900) {
    if (m) b.va = (b.recibido - m.n) / ((t - m.t) / 1000);
    b.medida = { t, n: b.recibido };
  }
  return Math.max(0, b.va || 0);
};

// --- música y vídeo ---
/// Una entrada por enlace, para que cada una tenga su sitio desde el principio.
const medio = (v, x, que) => {
  const b = crea(v, {
    tipo: que.mp3 ? 'audio' : 'video',
    medio: true,
    url: x.url,
    referer: x.referer || '',
    nombre: x.nombre || x.url.replace(/^https?:\/\/(www\.)?/, ''),
    que: { ...que, referer: x.referer, nombre: x.propio ? x.nombre : '' },
    conNombre: !!x.nombre,
  });
  b.otra = () => {
    Object.assign(b, {
      estado: 'progressing',
      nota: '',
      recibido: 0,
      total: 0,
      lleva: undefined,
      t: 0,
      tanda: tanda(b.de),
      otra: b.otra,
    });
    encola([b]);
  };
  return b;
};
async function haz(b) {
  b.espera = false;
  b.nota = 'Buscando el archivo…';
  const Tor = require('../network/tor');
  const t = B.bajar(b.url, b.que, Tor.es(b.de) ? Tor.direccion() : !!b.de, x => {
    if (!viva(b)) return;
    if (x.titulo) {
      if (!b.conNombre) b.nombre = x.titulo;
      return avisa();
    }
    b.lleva = x.n;
    b.sin = !!x.sin;
    b.recibido = Math.round(x.n * 1000);
    b.total = x.sin ? 0 : 1000;
    b.nota = x.nota;
    avisa();
  });
  b.item = { cancel: t.cancela, canResume: () => false };
  avisa();
  try {
    const f = await t.promesa,
      d = libre(path.join(Ventana.carpetaDescargas(b.de), path.basename(f)));
    D.crea(path.dirname(d));
    await fs.promises.copyFile(f, d, fs.constants.COPYFILE_EXCL);
    acaba(b, { ruta: d, estado: 'completed', recibido: fs.statSync(d).size });
  } catch (e) {
    const c = !!e.cancelada;
    acaba(b, { estado: c ? 'cancelled' : 'interrupted', nota: c ? '' : e.message });
  }
  t.limpia();
}
/// Unas pocas a la vez, para no ahogar la conexión ni que la web lo tome por un ataque.
const encola = l => {
  for (const b of l) {
    b.espera = true;
    cola.push(b);
  }
  tira();
  avisa();
};
function tira() {
  while (enCurso < A_LA_VEZ && cola.length) {
    const b = cola.shift();
    if (!viva(b) || !b.espera) continue;
    enCurso++;
    haz(b)
      .catch(e => console.error(e))
      .finally(() => {
        enCurso--;
        tira();
      });
  }
}
const bajaMedio = (v, p, que) => {
  const b = medio(v, { url: p.url, nombre: p.titulo }, que);
  ensena(v);
  return haz(b);
};
/// Los elegidos en la descarga avanzada.
const bajaVarias = (v, l) => {
  encola(l.map(x => medio(v, x, { mp3: x.mp3, calidad: x.calidad })));
  ensena(v);
};

// --- una lista de enlaces pegada ---
const SUELTO =
  /\.(zip|rar|7z|gz|xz|bz2|tar|iso|img|pdf|docx?|xlsx?|pptx?|epub|deb|rpm|appimage|exe|msi|dmg|pkg|apk|jpe?g|png|gif|webp|csv|txt)$/i;
const ENTERA =
  /^https?:\/\/((www\.|m\.|music\.)?youtube\.com\/playlist\?|soundcloud\.com\/[^/]+\/sets\/|[\w-]+\.bandcamp\.com\/album\/|(www\.)?dailymotion\.com\/playlist\/|vimeo\.com\/(showcase|album)\/)/i;
/// Los enlaces de un texto, vengan como vengan: uno por línea, seguidos o en medio de una conversación.
function lee(t) {
  const l = [],
    ya = new Set();
  let repes = 0,
    malas = 0;
  for (const x of String(t || '')
    .slice(0, 5e5)
    .split(/[\s<>"]+/)) {
    let u = x.replace(/^[([«'*-]+|[)\]»',;.]+$/g, '');
    if (!u) continue;
    if (/^(www\.|(youtu\.be|youtube\.com|vimeo\.com|soundcloud\.com)\/)/i.test(u)) u = 'https://' + u;
    const m = T.esMagnet(u);
    if (!m && !/^https?:\/\//i.test(u)) {
      if (/:\/\/|^magnet:/i.test(u)) malas++;
      continue;
    }
    if (!m && !D.origen(u)) {
      malas++;
      continue;
    }
    const k = m ? u.toLowerCase().match(/btih:(\w+)/)[1] : AV.deMarco(u) || new URL(u).href;
    if (ya.has(k)) {
      repes++;
      continue;
    }
    ya.add(k);
    let ruta = '';
    try {
      ruta = new URL(u).pathname;
    } catch {}
    l.push({
      url: m ? u : new URL(u).href,
      clase:
        m || /\.torrent$/i.test(ruta) ? 'torrent' : SUELTO.test(ruta) ? 'archivo' : ENTERA.test(u) ? 'lista' : 'medio',
    });
  }
  return { l: l.slice(0, 500), repes, malas };
}
const cuenta = t => {
  const { l, repes, malas } = lee(t),
    n = k => l.filter(x => x.clase === k).length;
  return {
    n: l.length,
    medios: n('medio') + n('lista'),
    listas: n('lista'),
    torrents: n('torrent'),
    archivos: n('archivo'),
    repes,
    malas,
  };
};
function bajaLista(v, x) {
  const { l } = lee(x?.texto);
  if (!l.length) return;
  const mp3 = x.mp3 !== false,
    que = {
      mp3,
      calidad: mp3 ? ([128, 192, 256, 320].includes(x.calidad) ? x.calidad : 320) : Math.max(0, x.calidad | 0),
    },
    m = [];
  for (const y of l) {
    if (y.clase === 'archivo') v.ses.downloadURL(y.url);
    else if (y.clase === 'torrent') torrent(v, y.url, { directo: true, url: y.url });
    else if (!B.posible()) continue;
    else if (y.clase === 'lista') desplega(v, y.url, que);
    else m.push(medio(v, y, que));
  }
  encola(m);
  ensena(v);
}
/// Una lista de reproducción se cambia por sus canciones o vídeos, cada uno en su fila.
async function desplega(v, url, que) {
  const Tor = require('../network/tor'),
    b = crea(v, {
      tipo: que.mp3 ? 'audio' : 'video',
      medio: true,
      url,
      nombre: url.replace(/^https?:\/\/(www\.)?/, ''),
      nota: 'Leyendo la lista…',
    }),
    y = AV.deYtdlp(url, v.tor ? Tor.direccion() : !!v.privada);
  b.item = {
    cancel: () => {
      y.corta();
      acaba(b, { estado: 'cancelled' });
    },
    canResume: () => false,
  };
  b.otra = () => {
    quita(b);
    desplega(v, url, que);
  };
  avisa();
  const l = await y.promesa;
  if (!viva(b)) return;
  if (!l.length) return acaba(b, { estado: 'interrupted', nota: 'No se ha podido leer esa lista' });
  const m = l.map(z => medio(v, { url: z.url, nombre: z.nombre }, que));
  for (const z of m) z.tanda = b.tanda;
  bajadas.splice(bajadas.indexOf(b), 1);
  encola(m);
}

// --- torrents ---
/// Los torrents no pasan por Tor ni por un proxy puesto a mano: quien comparte vería la conexión de verdad.
const noVale = v =>
  v?.tor
    ? 'Los torrents no van por Tor: ábrelo en una ventana normal'
    : R.activa()
      ? 'Los torrents no van por la VPN y te descubrirían: quítala antes en Ajustes, Seguridad'
      : P.fijo()
        ? 'Los torrents no pasan por tu proxy y te descubrirían'
        : '';
/// Se enciende la VPN o se pone un proxy: los torrents se paran en el acto, y siguen solos al quitarlo.
P.alCambiar(() => {
  const no = noVale();
  if (no)
    for (const v of ventanas)
      if (v.mirando) {
        v.mirando.cancela();
        v.cierraPanel(['torrent']);
        v.avisa(no, { texto: 'Vale', hacer() {} });
      }
  for (const b of [...bajadas]) {
    if (!b.torrent || !viva(b) || !b.item) continue;
    if (!no) {
      if (b.porRed) b.item.resume();
    } else if (!b.mandos) {
      b.item.cancel();
      acaba(b, { estado: 'interrupted', nota: no });
    } else if (!b.pausada) {
      b.item.pause();
      b.porRed = true;
      apunta();
    }
  }
  avisa();
});
/// Un fallo que ya está escrito para el usuario. Los demás se cambian por uno que se entienda.
const aviso = texto => Object.assign(Error(texto), { claro: true });
async function torrent(v, dato, { directo, url } = {}) {
  if (!v || v.w.isDestroyed()) return;
  const no = noVale(v);
  if (no) {
    v.cierraPanel();
    return v.avisa(no, { texto: 'Vale', hacer() {} });
  }
  const magnet = typeof dato === 'string' && T.esMagnet(dato),
    nombre = magnet
      ? decodeURIComponent(
          (/[?&]dn=([^&]+)/.exec(dato)?.[1] || 'Torrent').replace(/\+/g, ' ').replace(/%(?![0-9a-f]{2})/gi, '%25'),
        )
      : 'Torrent';
  const b = directo && crea(v, { torrent: true, url, nombre, nota: 'Mirando qué lleva…' });
  let m = { cancela() {} };
  if (b) {
    b.item = {
      cancel: () => {
        m.cancela();
        acaba(b, { estado: 'cancelled' });
      },
      canResume: () => false,
    };
    b.otra = () => {
      quita(b);
      torrent(v, dato, { directo, url });
    };
    avisa();
  }
  const x = { b };
  if (!b) {
    v.mirando?.cancela();
    v.mirando = x;
    x.cancela = () => {
      if (v.mirando === x) v.mirando = null;
      m.cancela();
    };
    if (magnet) v.abre('torrent', { nombre, buscando: true });
  }
  try {
    if (!magnet && typeof dato === 'string') {
      const r = await v.ses.fetch(dato);
      dato = Buffer.from(await r.arrayBuffer());
    }
    if (!magnet && !T.esArchivo(dato)) throw aviso('Ese torrent está dañado o no es válido');
    m = T.mira(dato);
    const f = await m.promesa,
      no = noVale(v);
    if (no) {
      m.cancela();
      throw aviso(no); // Se ha encendido la VPN mientras tanto.
    }
    f.url = url || (magnet ? dato : '');
    if (b && !viva(b)) return m.cancela();
    if (bajadas.some(y => y.torrent && y !== b && y.hash === f.hash && viva(y))) {
      m.cancela();
      throw aviso('Ese torrent ya se está descargando');
    }
    if (b)
      return empieza(
        v,
        f,
        f.archivos.map((_, i) => i),
        b,
      );
    if (v.mirando !== x || v.w.isDestroyed()) return m.cancela();
    x.f = f;
    x.destino = Ventana.carpetaDescargas(de(v));
    v.abre('torrent', { nombre: f.nombre, tam: f.tam, archivos: f.archivos, carpeta: corta(x.destino) });
  } catch (e) {
    if (e.cancelada) return;
    const t = e.claro ? e.message : 'No se ha podido abrir ese torrent';
    if (b) return acaba(b, { estado: 'interrupted', nota: t });
    if (v.mirando === x) {
      v.mirando = null;
      v.cierraPanel(['torrent']);
      v.avisa(t);
    }
  }
}
const corta = c => {
  const h = app.getPath('home');
  return c === h || c.startsWith(h + path.sep) ? '~' + c.slice(h.length) : c;
};
async function carpetaTorrent(v) {
  const x = v.mirando;
  if (!x?.f) return;
  const r = await dialog.showOpenDialog(v.w, {
    title: 'Dónde guardarlo',
    defaultPath: x.destino,
    properties: ['openDirectory', 'createDirectory'],
  });
  if (r.filePaths?.[0] && v.mirando === x && v.abierto?.tipo === 'torrent') {
    x.destino = r.filePaths[0];
    v.abre('torrent', { ...v.abierto.datos, carpeta: corta(x.destino) });
  }
}
function bajaTorrent(v, filas) {
  const x = v.mirando;
  if (!x?.f || !Array.isArray(filas)) return;
  const l = [...new Set(filas)].filter(i => Number.isInteger(i) && x.f.archivos[i]);
  if (!l.length) return;
  v.mirando = null;
  empieza(v, x.f, l, null, { destino: x.destino });
  ensena(v);
}
/// Pone en marcha un torrent, nuevo o de la última vez.
function empieza(v, f, elegidos, b, { destino = Ventana.carpetaDescargas(b ? b.de : de(v)), pausado } = {}) {
  const total = elegidos.reduce((n, i) => n + f.archivos[i].tam, 0);
  b ||= crea(v, { torrent: true });
  Object.assign(b, {
    nombre: f.nombre,
    hash: f.hash,
    url: f.url || '',
    total,
    nota: '',
    elegidos,
    destino,
    pausada: !!pausado || !!noVale(),
    porRed: !pausado && !!noVale(), // Parado por la VPN o el proxy, no por el usuario.
  });
  try {
    D.crea(destino);
    const s = fs.statfsSync?.(destino);
    if (s && s.bavail * s.bsize < total * 1.02) throw 0;
  } catch (e) {
    if (e === 0) {
      b.otra = null;
      return acaba(b, { estado: 'interrupted', nota: `No cabe en el disco: ocupa ${tam(total)}` });
    }
  }
  const m = T.baja({ ...f, elegidos, guarda: !b.de }, destino, libre, x => {
    if (x.que === 'va') {
      if (!viva(b) || b.pausada) return;
      Object.assign(b, { recibido: x.recibido, total: x.total, ritmo: x.ritmo, pares: x.pares });
    }
    if (x.que === 'hecho') {
      olvida(b);
      acaba(b, { estado: 'completed', ruta: x.ruta, recibido: x.total });
    }
    if (x.que === 'error') {
      acaba(b, { estado: 'interrupted', nota: x.texto });
    }
    avisa();
  });
  b.item = {
    isPaused: () => b.pausada,
    pause: () => {
      b.pausada = true;
      b.porRed = false;
      b.ritmo = 0;
      m.pausa();
      apunta();
    },
    resume: () => {
      if (noVale()) return;
      b.pausada = b.porRed = false;
      m.sigue();
      apunta();
    },
    cancel: () => {
      m.quita();
      olvida(b);
      acaba(b, { estado: 'cancelled' });
    },
    canResume: () => false,
  };
  b.otra = () => {
    if (noVale()) return;
    const i = b.mandos;
    Object.assign(b, { estado: 'progressing', nota: '', t: 0, item: i });
    m.sigue();
    apunta();
    avisa();
  };
  b.mandos = b.item;
  b.suelta = m.quita;
  if (!b.pausada) m.arranca();
  apunta();
  avisa();
}
/// Los que están a medias se apuntan, para seguir al volver a abrir Ruster. Los de una ventana privada, no.
const apunta = () => {
  D.datos().torrents = bajadas
    .filter(b => b.torrent && b.hash && !b.de && (viva(b) || b.estado === 'interrupted') && !b.olvidado)
    .map(b => ({
      hash: b.hash,
      url: b.url,
      elegidos: b.elegidos,
      destino: b.destino,
      pausado: !!b.pausada && !b.porRed,
    }));
  D.guardar();
};
const olvida = b => {
  b.olvidado = true;
  apunta();
};
async function recupera() {
  for (const x of [...(D.datos().torrents || [])]) {
    const t = T.guardado(x.hash);
    if (!t) continue;
    try {
      const m = T.mira(t),
        f = await m.promesa;
      m.cancela();
      if (!bajadas.some(b => b.hash === f.hash && !b.olvidado))
        empieza(
          null,
          { ...f, dir: null, id: 0, url: x.url },
          x.elegidos.filter(i => f.archivos[i]),
          null,
          { destino: x.destino, pausado: x.pausado },
        );
    } catch (e) {
      console.error('Torrent:', e.message);
    }
  }
}
const eligeTorrent = async v => {
  const r = await dialog.showOpenDialog(v.w, {
    title: 'Abrir un torrent',
    filters: [{ name: 'Torrents', extensions: ['torrent'] }],
    properties: ['openFile'],
  });
  if (r.filePaths?.[0]) abreTorrent(v, r.filePaths[0]);
};
const abreTorrent = (v, f) => {
  let b;
  try {
    b = fs.readFileSync(f);
  } catch {
    return v.avisa('No se ha podido abrir ese torrent');
  }
  return torrent(v, b);
};

// --- lo que se hace con cada una ---
function quita(b) {
  if (viva(b)) b.item?.cancel();
  else if (b.torrent && b.estado === 'interrupted' && b.suelta) {
    b.suelta();
    olvida(b);
  }
  const i = bajadas.indexOf(b);
  if (i >= 0) bajadas.splice(i, 1);
  guarda();
}
function haceCon(v, o, id) {
  if (o === 'cancela-todo') {
    cola.length = 0;
    for (const b of suyas(v).filter(viva)) b.espera ? acaba(b, { estado: 'cancelled' }) : b.item?.cancel();
    return avisa();
  }
  if (o === 'limpia') {
    for (const b of suyas(v).filter(b => !viva(b))) quita(b);
    return avisa();
  }
  const b = suyas(v).find(x => x.id === id);
  if (!b) return;
  if ((o === 'abrir' || o === 'carpeta') && b.estado === 'completed') {
    b.mirado = 0;
    if (!esta(b)) return avisa();
  }
  if (o === 'abrir') shell.openPath(b.ruta);
  if (o === 'carpeta') D.datos().gestor ? abreCarpeta(path.dirname(b.ruta), b.ruta) : shell.showItemInFolder(b.ruta);
  const no = b.torrent && (o === 'seguir' || o === 'otra' || (o === 'pausa' && b.pausada)) && noVale(v);
  if (no) {
    v.cierraPanel(['descargas']);
    return v.avisa(no, { texto: 'Vale', hacer() {} });
  }
  if (o === 'pausa' && !b.medio)
    b.torrent
      ? b.pausada
        ? b.item?.resume()
        : b.item?.pause()
      : b.item?.isPaused()
        ? b.item.resume()
        : b.item?.pause();
  if (o === 'cancelar') {
    if (b.espera) acaba(b, { estado: 'cancelled' });
    else b.item?.cancel();
  }
  if (o === 'seguir') b.item?.resume();
  if (o === 'otra' && !viva(b)) b.otra?.();
  if (o === 'quitar') quita(b);
  avisa();
}
/// Al cerrar la última de una clase de ventanas privadas se corta lo suyo y se olvida.
function alCerrar() {
  const q = new Set([...ventanas].map(v => v.privada));
  for (const b of [...bajadas])
    if (b.de && !q.has(b.de)) {
      if (viva(b) && (b.medio || b.torrent)) {
        if (b.espera) b.estado = 'cancelled';
        else b.item?.cancel();
      }
      if (!viva(b)) {
        const i = bajadas.indexOf(b);
        if (i >= 0) bajadas.splice(i, 1);
      }
    }
}
function inicia(x) {
  ({ abreCarpeta, enfocada } = x);
  for (const y of D.datos().descargas || [])
    if (y?.ruta && !D.reservada(y.url || ''))
      bajadas.push({
        id: siguiente++,
        tanda: 0,
        de: null,
        nombre: y.nombre,
        ruta: y.ruta,
        url: y.url,
        tipo: y.tipo === 'torrent' ? undefined : y.tipo,
        torrent: y.tipo === 'torrent',
        olvidado: true,
        estado: 'completed',
        recibido: y.tam,
        total: y.tam,
        t: y.t,
      });
  recupera();
}
Ventana.magnet = (v, u) => (T.esMagnet(u) ? torrent(v, u) : v.avisa('Ese enlace magnet no es válido'));
const borra = () => {
  for (let i = bajadas.length; i--;) if (!bajadas[i].de && !viva(bajadas[i])) bajadas.splice(i, 1);
  D.datos().descargas = [];
  avisa();
};
module.exports = {
  bajadas,
  inicia,
  alBajar,
  pide,
  alCerrar,
  lista,
  paraPanel,
  ensena,
  bajaMedio,
  bajaVarias,
  bajaLista,
  cuenta,
  lee,
  torrent,
  bajaTorrent,
  carpetaTorrent,
  abreTorrent,
  eligeTorrent,
  haceCon,
  borra,
  guarda,
  avisa,
  pega: async () => (await K.lee()).slice(0, 5e5),
};
