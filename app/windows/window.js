'use strict';
// Una ventana: la barra (ui/toolbar.html), una vista por pestaña y, encima, el panel de avisos y listas.
// Aquí se crea, se coloca y se cierra. Lo demás son partes, cada una en su archivo, que se suman a la clase.
const { BrowserWindow, WebContentsView, session } = require('electron');
const path = require('path'),
  C = require('../storage/columns'),
  D = require('../storage/data'),
  P = require('../profiles/profiles'),
  T = require('../network/tor'),
  S = require('./shared'),
  tema = require('./theme'),
  { olvidaSesion } = require('../network/https'),
  { iconoDe, olvidaIconos, ponIcono, traeIconos } = require('./favicons'),
  { guardaSesion } = require('./saved-session'),
  { t } = require('../i18n');
const U = require('../language/subtitles');
const { INICIO, LINUX, MAC, PREF_UI, deWC, todas, ventanas } = S;
const PARTES = [
  require('./tabs'),
  require('./tab-groups'),
  require('./sleep'),
  require('./split-view'),
  require('./page-events'),
  require('./toolbar'),
  require('./panel'),
  require('./menus'),
  require('./bookmarks-bar'),
  require('./extensions-bar'),
  require('./shortcuts'),
  require('./voice'),
  require('./reading-list'),
  require('./capture'),
];
/// Entre 180 y 400, o el de siempre si no es un número.
const anchoColumna = n => (Number.isFinite(+n) ? Math.min(400, Math.max(180, Math.round(+n))) : 220);
class Ventana extends PARTES.reduce((Base, parte) => parte(Base), Object) {
  constructor({ privada = null, emergente = false, web = null, ancho, alto, x, y, maximizada } = {}) {
    super();
    const g = (!emergente || web) && D.datos().ventana;
    this.privada = privada;
    this.tor = T.es(privada);
    this.web = web;
    this.emergente = emergente || !!web;
    this.pestanas = [];
    this.grupos = []; // tab-groups.js
    this.actual = null;
    this.cerradas = [];
    this.abierto = null;
    this.completa = false;
    this.claude = null;
    this.abriendo = new WeakSet(); // Páginas cuyas herramientas de desarrollador se están abriendo.
    this.ses = privada ? session.fromPartition(privada) : session.defaultSession;
    S.preparaSesion(this.ses, !!privada, this.tor);
    this.w = new BrowserWindow({
      width: ancho || g?.ancho || 1280,
      height: alto || g?.alto || 860,
      ...(x !== undefined ? { x, y } : {}),
      minWidth: 380,
      minHeight: 260,
      show: false,
      title: 'Ruster',
      icon: MAC ? undefined : require('./appearance').deVentana(),
      backgroundColor: tema.fondoVentana(privada),
      titleBarStyle: MAC ? 'hidden' : LINUX ? undefined : 'hidden',
      frame: !LINUX,
      ...(MAC
        ? // A la altura de las pestañas, que van pegadas abajo. Sin ellas, en el centro de la barra.
          { trafficLightPosition: this.semaforo }
        : LINUX
          ? {}
          : { titleBarOverlay: this.botones() }),
      webPreferences: PREF_UI,
    });
    this.w.webContents.loadFile(path.join(__dirname, '../ui/toolbar.html'), {
      hash: [
        process.platform,
        privada ? 'privada' : '',
        this.tor ? 'tor' : '',
        this.emergente ? 'emergente' : '',
        this.lateral ? 'lado' : '',
        web ? 'web' : '',
      ].join(','),
    });
    if (process.platform === 'win32' && P.actual() && !web)
      // Anclada a la barra de tareas, se vuelve a abrir con este perfil.
      this.w.setAppDetails({
        appId: P.nombreDeApp(),
        relaunchCommand: `"${process.execPath}" --perfil=${P.actual()}`,
        // Sin traducir: es el nombre del perfil.
        relaunchDisplayName: `Ruster (${P.este()?.nombre || P.actual()})`,
      });
    this.panel = new WebContentsView({ webPreferences: PREF_UI });
    this.panel.setBackgroundColor('#00000000');
    this.panel.setVisible(false);
    this.panel.webContents.loadFile(path.join(__dirname, '../ui/panel.html'));
    this.w.contentView.addChildView(this.panel);
    for (const wc of [this.w.webContents, this.panel.webContents]) {
      deWC.set(wc, { v: this });
      this.teclas(wc);
      wc.on('will-navigate', e => e.preventDefault());
      wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    }
    this.w.webContents.on('focus', () => this.cierraPanel(['rellenar']));
    this.panel.webContents.on('blur', () => {
      if (this.enCasilla) return; // Está abierto el menú de una de sus casillas.
      const suelta = ['escudo', 'traducir', 'descargas', 'bajar', 'guardar', 'extensiones', 'lecturas', 'pestanas'];
      if (suelta.includes(this.abierto?.tipo)) setTimeout(() => this.cierraPanel(suelta), 120);
      if (this.abierto?.tipo === 'menu') {
        this.menuCerrado = Date.now();
        this.cierraPanel(['menu']);
      }
    });
    if (maximizada ?? g?.maximizada) this.w.maximize();
    this.w.once('ready-to-show', () => this.w.show());
    this.w.on('resize', () => {
      this.cierraPanel(['menu', 'extensiones', 'rellenar']);
      this.cierraBurbuja();
      this.coloca();
      if (this.enPanel) {
        const [an, al] = this.w.getContentSize();
        this.alPanel({ medidas: [an, al - this.altoPanel] });
      }
    });
    for (const e of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'focus', 'blur'])
      this.w.on(e, () => {
        this.coloca();
        this.pinta();
        if (tema.OPACOS) this.ponBotones(); // La fila cambia de color al pasar delante o detrás.
      });
    // Dónde está cada ventana también se guarda, cuando deja de moverse.
    for (const e of ['move', 'resize'])
      this.w.on(e, () => {
        clearTimeout(this.relojSitio);
        this.relojSitio = setTimeout(guardaSesion, 600);
      });
    this.w.on('close', e => this.alCerrar(e));
    this.w.on('closed', () => {
      clearTimeout(this.relojSitio);
      ventanas.delete(this);
      this.pestanas = [];
      require('./tv').suelta(this);
      this.cierraBurbuja();
      this.cierraLateral();
      for (const y of [this.panel, this.banda, this.voz?.vista, this.recorte?.vista])
        if (y && !y.webContents.isDestroyed()) y.webContents.close();
      if (this.privada && ![...ventanas].some(v => v.privada === this.privada)) {
        this.ses.clearStorageData();
        olvidaSesion(this.ses);
        if (this.tor) T.suelta(this.ses);
      }
      S.alCerrarUltima(ventanas.size);
    });
    ventanas.add(this);
  }
  /// Lo que no es de ninguna hoja de estilo: los fondos y, en Windows, los botones de la ventana.
  ponTema() {
    if (this.w.isDestroyed()) return;
    this.w.setBackgroundColor(tema.fondoVentana(this.privada));
    if (!MAC) this.ponBotones();
    for (const p of this.pestanas) this.ponFondo(p);
  }
  /// Los tres botones, a la altura de la fila donde van: la de las pestañas o, si están a un lado, la de la dirección.
  ponBotones() {
    if (this.w.isDestroyed()) return;
    if (MAC) this.w.setWindowButtonPosition(this.semaforo);
    else if (!LINUX) this.w.setTitleBarOverlay(this.botones());
  }
  botones() {
    const fila = this.lateral ? 2 : !this.w || this.w.isFocused() ? 0 : 1;
    return tema.botones(this.privada, this.lateral ? 44 : 40, fila);
  }
  get semaforo() {
    return { x: 14, y: this.emergente ? 13 : this.lateral ? 15 : 16 };
  }
  get wc() {
    const p = this.actual?.vista?.webContents;
    return p && !p.isDestroyed() ? p : null;
  }
  get altoBarra() {
    if (this.completa) return 0;
    return this.web ? 40 : this.emergente ? 84 : (this.lateral ? 44 : 84) + (this.verBarra() ? 34 : 0);
  }
  /// Desde dónde salen los menús y las listas: justo bajo la fila de la dirección, tapando la de marcadores.
  get altoPanel() {
    return this.completa ? 0 : this.web ? 40 : this.lateral ? 42 : 82;
  }
  /// Las pestañas, en una columna a la izquierda. Las emergentes y las de una sola web no las enseñan.
  get lateral() {
    return !this.emergente && D.datos().ladoPestanas === 'izquierda';
  }
  /// Lo que ocupa la columna. Si a la página le quedaría muy poco, se contrae sola.
  columna() {
    if (!this.lateral || this.completa) return { ancho: 0 };
    const d = D.datos(),
      ancho = anchoColumna(d.anchoPestanas),
      sola = this.w.getContentSize()[0] - ancho < 380,
      contraida = sola || !!d.pestanasContraidas;
    return { ancho: contraida ? 48 : ancho, contraida, sola };
  }
  /// La de marcadores: si se quiere y hay algo que enseñar.
  verBarra() {
    return !this.emergente && !!D.datos().barra && C.hayMarcadores();
  }
  zona() {
    const [w, h] = this.w.getContentSize(),
      a = this.altoBarra,
      x = this.columna().ancho,
      c = (this.claude || this.panelExtension) && !this.completa ? Math.min(420, (w - x) >> 1) : 0;
    const v = this.voz && !this.completa ? Ventana.ALTO : 0; // La barra de leer en voz alta va debajo, sin tapar nada.
    return { x, y: a, width: Math.max(1, w - x - c), height: Math.max(1, h - a - v) };
  }
  /// Lo que se hace desde la columna: `ancho` al arrastrar su borde, o contraerla. `fin`: se ha soltado, y se guarda.
  cambiaColumna({ ancho, contrae, fin }) {
    const d = D.datos();
    if (ancho !== undefined) d.anchoPestanas = anchoColumna(ancho);
    if (contrae) d.pestanasContraidas = !d.pestanasContraidas;
    if (contrae || fin) D.guardar();
    for (const v of ventanas) if (v.lateral) v.coloca();
    todas();
  }
  coloca() {
    if (this.w.isDestroyed()) return;
    const z = this.zona();
    this.enPantalla();
    if (this.actual?.par) this.pinta(); // El separador y los rótulos van con las páginas.
    if (this.xVista !== z.x) {
      this.xVista = z.x;
      this.pinta(); // La barra tiene que saber si la columna se ha contraído sola.
    }
    if (this.claude) {
      const [w, h] = this.w.getContentSize();
      this.claude.setVisible(!this.completa);
      this.claude.setBounds({ x: z.x + z.width, y: z.y, width: w - z.x - z.width, height: h - z.y });
    }
    this.colocaVoz(z);
    this.colocaRecorte();
    this.colocaLateral(z);
    this.colocaPanel();
    this.colocaBanda();
    U.coloca(this);
  }
  /// La banda de «puede que el escudo haya estropeado esta web», abajo y sin quitarle el sitio a la página.
  colocaBanda() {
    const si = !!this.actual?.rota && !this.completa;
    if (this.w.isDestroyed() || (!si && !this.banda)) return;
    if (!this.banda) {
      this.banda = new WebContentsView({ webPreferences: PREF_UI });
      this.banda.setBackgroundColor('#00000000');
      const wc = this.banda.webContents;
      deWC.set(wc, { v: this });
      this.teclas(wc);
      wc.on('will-navigate', e => e.preventDefault());
      wc.setWindowOpenHandler(() => ({ action: 'deny' }));
      wc.loadFile(path.join(__dirname, '../ui/broken-site-bar.html'));
      this.w.contentView.addChildView(this.banda);
      this.w.contentView.addChildView(this.panel);
    }
    if (si) {
      const z = this.sitioDe(this.actual);
      this.banda.setBounds({ x: z.x, y: z.y + z.height - 44, width: z.width, height: 44 });
    }
    this.banda.setVisible(si);
  }

  async alCerrar(e) {
    if ((!this.emergente || this.web) && !this.w.isFullScreen()) {
      const b = this.w.getNormalBounds();
      D.datos().ventana = { ancho: b.width, alto: b.height, maximizada: this.w.isMaximized() };
      D.guardar();
    }
    if (this.lista || !this.pestanas.length) return;
    e.preventDefault();
    if (this.cerrando) return;
    guardaSesion();
    this.cerrando = true;
    for (const p of this.pestanas) this.desvela(p, t('sueno.seCierraVentana'));
    // Una a una: cualquiera puede avisar de que hay algo sin guardar.
    for (const p of [...this.pestanas]) {
      const wc = p.vista?.webContents;
      if (!wc || wc.isDestroyed()) {
        this.quita(p);
        continue;
      }
      const r = await new Promise(s => {
        this.queda = () => s(false);
        wc.once('destroyed', () => s(true));
        wc.close({ waitForBeforeUnload: true });
        setTimeout(() => {
          if (!wc.isDestroyed() && !this.preguntando) wc.close();
        }, 3000);
      });
      if (!r) {
        this.cerrando = false;
        Ventana.alQuedarse?.();
        return;
      }
    }
  }
}
Ventana.confiadas = new Set();

let numPrivada = 1;
const privada = u => {
  const v = new Ventana({ privada: 'privada-' + Date.now() + '-' + numPrivada++ });
  v.nueva(u);
  return v;
};
const conTor = u => {
  const v = new Ventana({ privada: T.PREFIJO + Date.now() + '-' + numPrivada++ });
  v.nueva(u);
  v.conTor().catch(() => {});
  return v;
};
/// Fuera todas las ventanas con Tor y lo que guardaban, y una nueva por otro camino. La nueva se abre antes, para no salir de Ruster.
async function nuevaIdentidad() {
  const viejas = [...ventanas].filter(v => v.tor),
    v = conTor();
  for (const x of viejas) x.w.destroy();
  T.sinCifrar.clear();
  T.cambiadas.clear();
  await T.reinicia();
  return v;
}
/// La misma página, saliendo por otro sitio.
async function nuevoCircuito(v) {
  await T.reinicia();
  if (v.actual) v.carga(v.actual, v.actual.url);
}
const abreComo = (u, modo) => (modo === 'tor' ? conTor(u) : privada(u));
Object.assign(S, { Ventana, privada, conTor, abreComo, nuevaIdentidad, nuevoCircuito });
tema.alCambiar(() => {
  for (const v of ventanas) v.ponTema();
});
C.alCambiar(() => {
  for (const v of ventanas) v.coloca(); // Con el primer marcador sale la barra, y con el último se va.
  todas();
  S.inicios();
});
module.exports = {
  Ventana,
  ventanas,
  deWC,
  iconoDe,
  traeIconos,
  ponIcono,
  olvidaIconos,
  todas,
  privada,
  conTor,
  abreComo,
  nuevaIdentidad,
  nuevoCircuito,
  INICIO,
  conecta: ({ preparaSesion, abrirDescargas, alCerrarUltima }) =>
    Object.assign(S, { preparaSesion, abrirDescargas, alCerrarUltima }),
};
