'use strict';
// Una ventana: la barra (ui/toolbar.html), una vista por pestaña y, encima, el panel de avisos y listas.
const { BrowserWindow, WebContentsView, Menu, clipboard, dialog, session, shell } = require('electron');
const path = require('path'),
  fs = require('fs'),
  D = require('../storage/data'),
  E = require('../shield/shield'),
  P = require('../network/proxy'),
  T = require('../network/tor');
const MAC = process.platform === 'darwin',
  LINUX = process.platform === 'linux',
  INICIO = 'ruster://inicio/';
const ventanas = new Set(),
  deWC = new Map(),
  iconos = new Map();
let siguiente = 1,
  numPrivada = 1,
  preparaSesion = () => {},
  abrirDescargas = () => [],
  alCerrarUltima = () => {};
const PREF = {
  preload: path.join(__dirname, '../preload.js'),
  sandbox: true,
  contextIsolation: true,
  nodeIntegration: false,
  nodeIntegrationInSubFrames: true,
  plugins: true,
  spellcheck: true,
  safeDialogs: true,
  focusOnNavigation: false,
};
const PREF_UI = { preload: path.join(__dirname, '../ui/preload-ui.js'), sandbox: true, contextIsolation: true };
const esInterna = u => u.startsWith('ruster://');

/// Las teclas, como las escribe cada sistema.
const atajo = t =>
  MAC
    ? t
        .split('+')
        .map(k => ({ CmdOrCtrl: '⌘', Cmd: '⌘', Ctrl: '⌃', Alt: '⌥', Shift: '⇧' })[k] || k)
        .sort((a, b) => (('⌃⌥⇧⌘'.indexOf(a) + 5) % 5) - (('⌃⌥⇧⌘'.indexOf(b) + 5) % 5))
        .join('')
    : t.replace('CmdOrCtrl', 'Ctrl').replace('Shift', 'Mayús');
class Ventana {
  constructor({ privada = null, emergente = false, web = null, ancho, alto, x, y } = {}) {
    const g = (!emergente || web) && D.datos().ventana;
    this.privada = privada;
    this.tor = T.es(privada);
    this.web = web;
    this.emergente = emergente || !!web;
    this.pestanas = [];
    this.actual = null;
    this.cerradas = [];
    this.abierto = null;
    this.completa = false;
    this.claude = null;
    this.abriendo = new WeakSet(); // Páginas cuyas herramientas de desarrollador se están abriendo.
    this.ses = privada ? session.fromPartition(privada) : session.defaultSession;
    preparaSesion(this.ses, !!privada, this.tor);
    this.w = new BrowserWindow({
      width: ancho || g?.ancho || 1280,
      height: alto || g?.alto || 860,
      ...(x !== undefined ? { x, y } : {}),
      minWidth: 380,
      minHeight: 260,
      show: false,
      title: 'Ruster',
      icon: MAC ? undefined : require('./appearance').archivo(),
      backgroundColor: '#ffffff',
      titleBarStyle: MAC ? 'hidden' : LINUX ? undefined : 'hidden',
      frame: !LINUX,
      ...(MAC
        ? // A la altura de las pestañas, que van pegadas abajo. Sin ellas, en el centro de la barra.
          { trafficLightPosition: { x: 14, y: this.emergente ? 13 : 16 } }
        : LINUX
          ? {}
          : { titleBarOverlay: { color: '#00000000', symbolColor: '#5f6368', height: 40 } }),
      webPreferences: PREF_UI,
    });
    this.w.webContents.loadFile(path.join(__dirname, '../ui/toolbar.html'), {
      hash: [
        process.platform,
        privada ? 'privada' : '',
        this.tor ? 'tor' : '',
        this.emergente ? 'emergente' : '',
        web ? 'web' : '',
      ].join(','),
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
    this.panel.webContents.on('blur', () => {
      if (['escudo', 'descargas', 'bajar'].includes(this.abierto?.tipo))
        setTimeout(() => this.cierraPanel(['escudo', 'descargas', 'bajar']), 120);
      if (this.abierto?.tipo === 'menu') {
        this.menuCerrado = Date.now();
        this.cierraPanel(['menu']);
      }
    });
    if (g?.maximizada) this.w.maximize();
    this.w.once('ready-to-show', () => this.w.show());
    this.w.on('resize', () => {
      this.cierraPanel(['menu']);
      this.coloca();
      if (this.enPanel) {
        const [an, al] = this.w.getContentSize();
        this.alPanel({ medidas: [an, al - (this.completa ? 0 : this.web ? 40 : 82)] });
      }
    });
    for (const e of ['maximize', 'unmaximize', 'enter-full-screen', 'leave-full-screen', 'focus', 'blur'])
      this.w.on(e, () => {
        this.coloca();
        this.pinta();
      });
    this.w.on('close', e => this.alCerrar(e));
    this.w.on('closed', () => {
      ventanas.delete(this);
      this.pestanas = [];
      for (const y of [this.panel, this.banda]) if (y && !y.webContents.isDestroyed()) y.webContents.close();
      if (this.privada && ![...ventanas].some(v => v.privada === this.privada)) {
        this.ses.clearStorageData();
        if (this.tor) T.suelta(this.ses);
      }
      alCerrarUltima(ventanas.size);
    });
    ventanas.add(this);
  }
  get wc() {
    const p = this.actual?.vista?.webContents;
    return p && !p.isDestroyed() ? p : null;
  }
  get altoBarra() {
    return this.completa ? 0 : this.web ? 40 : this.emergente ? 84 : 84 + (this.verBarra() ? 34 : 0);
  }
  verBarra() {
    return !this.emergente && D.datos().barra;
  }
  zona() {
    const [w, h] = this.w.getContentSize(),
      a = this.altoBarra,
      c = this.claude && !this.completa ? Math.min(420, w >> 1) : 0;
    return { x: 0, y: a, width: Math.max(1, w - c), height: Math.max(1, h - a) };
  }
  coloca() {
    if (this.w.isDestroyed()) return;
    const z = this.zona();
    this.actual?.vista?.setBounds(z);
    if (this.claude) {
      const [w, h] = this.w.getContentSize();
      this.claude.setVisible(!this.completa);
      this.claude.setBounds({ x: z.width, y: z.y, width: w - z.width, height: h - z.y });
    }
    this.colocaPanel();
    this.colocaBanda();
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
      const z = this.zona();
      this.banda.setBounds({ x: z.x, y: z.y + z.height - 44, width: z.width, height: 44 });
    }
    this.banda.setVisible(si);
  }

  // --- pestañas ---
  /// `opciones` llega cuando la abre una web: así conserva la relación con quien la abrió (pagos, inicio de sesión).
  nueva(url, { delante = true, opciones, tras, dormida, titulo } = {}) {
    const p = {
      id: siguiente++,
      url: url || INICIO,
      titulo: titulo || '',
      icono: '',
      cargando: false,
      quitados: 0,
      pedidos: [],
      gesto: 0,
      vista: null,
    };
    const i = tras ? this.pestanas.indexOf(tras) + 1 : this.pestanas.length;
    this.pestanas.splice(i || this.pestanas.length, 0, p);
    if (!dormida) this.despierta(p, opciones);
    if (delante || !this.actual) this.elige(p);
    else this.pinta();
    return p;
  }
  despierta(p, opciones) {
    if (p.vista) return;
    p.vista = new WebContentsView(
      opciones
        ? { ...opciones, webPreferences: { ...opciones.webPreferences, ...PREF } }
        : { webPreferences: { ...PREF, session: this.ses } },
    );
    p.vista.setBackgroundColor('#ffffff');
    p.vista.setVisible(false);
    this.vigila(p);
    this.w.contentView.addChildView(p.vista, 0);
    if (!opciones) this.carga(p, p.url);
  }
  carga(p, u) {
    p.url = u;
    const w = p.vista.webContents;
    const va = () => {
      if (!w.isDestroyed() && p.url === u) w.loadURL(u).catch(() => {});
    };
    P.espera(this.ses)
      .then(() => (this.tor && !u.startsWith('ruster:') ? this.conTor() : 0))
      .then(va, va);
  }
  /// Espera a que Tor conecte. Si no puede, la página da error: por la conexión normal no sale.
  conTor() {
    return T.listo().catch(e => {
      this.avisa(e.message);
      throw e;
    });
  }
  elige(p) {
    if (!p || this.w.isDestroyed()) return;
    this.despierta(p);
    if (this.completa) this.pantallaCompleta(false);
    const antes = this.actual;
    this.actual = p;
    if (antes !== p) {
      this.cierraPanel();
      if (antes?.vista) antes.vista.setVisible(false);
    }
    p.vista.setBounds(this.zona());
    p.vista.setVisible(true);
    if (esInterna(p.url) && p.url === INICIO) this.enfocaBarra();
    else p.vista.webContents.focus();
    this.pinta();
    this.muestra();
    Ventana.alVer?.(this, p);
  }
  mueve(p, i) {
    const l = this.pestanas;
    l.splice(l.indexOf(p), 1);
    l.splice(Math.max(0, Math.min(i, l.length)), 0, p);
    this.pinta();
  }
  /// A otra ventana, con la página viva.
  lleva(p, otra) {
    if (this.privada !== otra.privada) return;
    const i = this.pestanas.indexOf(p);
    this.pestanas.splice(i, 1);
    if (p.vista) {
      this.w.contentView.removeChildView(p.vista);
      otra.w.contentView.addChildView(p.vista, 0);
      deWC.set(p.vista.webContents, { v: otra, p });
    }
    if (this.actual === p) {
      this.actual = null;
      this.elige(this.pestanas[Math.min(i, this.pestanas.length - 1)]);
    }
    otra.pestanas.push(p);
    otra.elige(p);
    this.pinta();
    if (!this.pestanas.length) this.w.close();
  }
  cierra(p) {
    if (p.vista && !p.vista.webContents.isDestroyed()) p.vista.webContents.close({ waitForBeforeUnload: true });
    else this.quita(p);
  }
  quita(p) {
    const i = this.pestanas.indexOf(p);
    if (i < 0) return;
    this.pestanas.splice(i, 1);
    p.pedidos.forEach(x => x.fin(null));
    p.pedidos = [];
    if (p.url && !esInterna(p.url)) {
      this.cerradas.push({ url: p.url, titulo: p.titulo });
      if (this.cerradas.length > 25) this.cerradas.shift();
    }
    if (this.w.isDestroyed()) return;
    if (p.vista) this.w.contentView.removeChildView(p.vista);
    if (!this.pestanas.length) {
      this.lista = true;
      return this.w.close();
    }
    if (this.actual === p) {
      this.actual = null;
      if (this.completa) this.pantallaCompleta(false);
      this.elige(this.pestanas.find(x => x.id === p.madre) || this.pestanas[Math.min(i, this.pestanas.length - 1)]);
    }
    if (!this.cerrando) guardaSesion();
    this.pinta();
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

  vigila(p) {
    const wc = p.vista.webContents;
    deWC.set(wc, { v: this, p });
    const mia = () => deWC.get(wc)?.v || this,
      pinta = () => mia().pinta();
    this.teclas(wc);
    P.webrtc(wc);
    const cambia = (u, nueva) => {
      if (!u.startsWith('ruster://error/')) p.url = u;
      else p.url = new URL(u).searchParams.get('u') || u;
      if (nueva) {
        if (mia().actual === p) mia().cierraPanel(['avanzada']);
        p.quitados = p.yendo?.quitados || 0;
        p.cortados = p.yendo?.cortados || 0;
        p.yendo = null;
        p.rota = '';
        p.vuelta = (p.vuelta || 0) + 1;
        p.insiste = p.recargada?.url === u && Date.now() - p.recargada.t < 90e3 ? p.recargada.n : 0;
        p.medios = (p.medios || []).filter(m => m.de === u.split('#')[0]);
        // Dentro de la misma web se deja: si es el mismo, Chromium no vuelve a avisar.
        const o = D.origen(p.url);
        if (!o || o !== p.deQuien) p.icono = '';
        p.deQuien = o; // «p.url» no sirve para comparar: cambia nada más pedir otra dirección.
        // Al recargar tampoco avisa del título si no cambia.
        if (u !== p.yaEra) p.titulo = '';
        p.yaEra = u;
        p.pedidos = p.pedidos.filter(x => x.sigue || (x.fin(null), false));
        mia().muestra();
      }
      if (!this.privada) D.visita(u, wc.getTitle());
      guardaSesion();
      pinta();
    };
    // El motor de Windows 7 da los datos sueltos; los nuevos, dentro del aviso.
    const va = (e, u, dentro, principal) => {
      if ((e.isMainFrame ?? principal) && !(e.isSameDocument ?? dentro))
        p.yendo = { url: e.url ?? u, quitados: 0, cortados: 0 };
    };
    wc.on('did-start-navigation', va);
    wc.on('did-redirect-navigation', va);
    wc.on('did-navigate', (_, u) => cambia(u, true));
    wc.on('did-navigate-in-page', (_, u, principal) => {
      if (principal) cambia(u, false);
    });
    wc.on('page-title-updated', (_, t) => {
      p.titulo = t;
      const h = D.datos().historial.at(-1);
      if (!this.privada && h?.url === p.url) {
        h.titulo = t;
        D.guardar();
      }
      pinta();
    });
    wc.on('page-favicon-updated', async (_, l) => {
      const turno = (p.turnoIcono = (p.turnoIcono || 0) + 1);
      p.ultimoIcono = '';
      const i = await icono(l, this.ses, D.origen(p.url));
      // Si mientras tanto ha llegado otro aviso, vale el último.
      if (wc.isDestroyed() || p.turnoIcono !== turno) return;
      p.ultimoIcono = i;
      p.icono = D.origen(wc.getURL()) ? i : '';
      pinta();
    });
    wc.on('did-start-loading', () => {
      p.cargando = true;
      pinta();
    });
    wc.on('did-stop-loading', () => {
      p.cargando = false;
      // Otra web con el mismo icono: tampoco avisa.
      if (!p.icono && D.origen(wc.getURL())) p.icono = p.ultimoIcono || '';
      p.titulo ||= wc.getTitle();
      pinta();
      Ventana.alParar?.(mia(), p);
    });
    wc.on('audio-state-changed', e => {
      p.suena = e.audible;
      pinta();
    });
    wc.on('did-fail-load', (_, c, texto, u, principal) => {
      if (!principal || c === -3 || !/^https?:/.test(u)) return;
      // «https» se supuso al escribirla sin él: si no contesta, se prueba sin cifrar, una vez.
      if (p.supuesta === u) {
        p.supuesta = null;
        if (c > -200) return mia().carga(p, u.replace('https:', 'http:'));
      }
      wc.loadURL(`ruster://error/?c=${c}&t=${encodeURIComponent(texto)}&u=${encodeURIComponent(u)}`).catch(() => {});
    });
    wc.on('render-process-gone', (_, d) => {
      if (d.reason !== 'clean-exit' && !wc.isDestroyed())
        wc.loadURL(`ruster://error/?c=caida&u=${encodeURIComponent(p.url)}`).catch(() => {});
    });
    wc.on('unresponsive', async () => {
      const v = mia();
      const { response } = await dialog.showMessageBox(v.w, {
        message: 'Esta página no responde',
        detail: p.titulo,
        buttons: ['Esperar', 'Cerrar la página'],
        defaultId: 0,
      });
      if (response && !wc.isDestroyed()) wc.forcefullyCrashRenderer();
    });
    // Una web no puede entrar en las páginas internas: tienen los ajustes y las contraseñas.
    wc.on('will-frame-navigate', e => {
      if (/^magnet:/i.test(e.url)) {
        e.preventDefault();
        if (Date.now() - p.gesto < 10000) Ventana.magnet?.(mia(), e.url);
        return;
      }
      if (esInterna(e.url) && !(e.frame?.url || '').startsWith('ruster://')) e.preventDefault();
    });
    // En una web usada como aplicación, los enlaces de fuera van al navegador.
    wc.on('will-navigate', e => {
      const w = mia().web;
      if (w && /^https?:/.test(e.url) && !w.suya(e.url) && D.huesped(wc.getURL()) && w.suya(wc.getURL())) {
        e.preventDefault();
        Ventana.fuera(e.url);
      }
    });
    wc.on('input-event', (_, i) => {
      if (/^(mouseDown|mouseUp|keyDown|rawKeyDown|gestureTap|touchEnd)$/.test(i.type)) p.gesto = Date.now();
    });
    wc.setWindowOpenHandler(d => {
      if (esInterna(d.url) && !esInterna(wc.getURL())) return { action: 'deny' };
      const v = mia();
      if (/^magnet:/i.test(d.url)) {
        if (Date.now() - p.gesto < 10000) Ventana.magnet?.(v, d.url);
        return { action: 'deny' };
      }
      if (v.web) {
        if (!v.web.suya(d.url)) {
          if (/^https?:/.test(d.url)) Ventana.fuera(d.url);
          return { action: 'deny' };
        }
        if (v.web.ventanas)
          return {
            action: 'allow',
            createWindow: o => new Ventana({ web: v.web }).nueva(d.url, { opciones: o }).vista.webContents,
          };
      }
      // Ventanas que nadie ha pedido con un clic: se avisa y se dejan elegir, como en Chrome.
      if (Date.now() - p.gesto > 5000) {
        v.avisa(
          'Se ha bloqueado una ventana emergente',
          /^https?:/.test(d.url) ? { texto: 'Abrirla', hacer: () => v.nueva(d.url, { tras: p }) } : null,
        );
        return { action: 'deny' };
      }
      return {
        action: 'allow',
        createWindow: o => {
          if (d.disposition === 'new-window' && d.features) {
            const n = new Ventana({
              privada: v.privada,
              emergente: true,
              ancho: Math.max(420, o.width || 620),
              alto: Math.max(360, (o.height || 640) + 84),
            });
            return n.nueva(d.url, { opciones: o }).vista.webContents;
          }
          const t = v.nueva(d.url, { delante: d.disposition !== 'background-tab', opciones: o, tras: p });
          t.madre = p.id;
          return t.vista.webContents;
        },
      };
    });
    wc.on('will-prevent-unload', e => {
      const v = mia();
      v.elige(p);
      v.preguntando = true;
      const r = dialog.showMessageBoxSync(v.w, {
        type: 'question',
        message: '¿Salir de esta página?',
        detail: 'Puede que no se guarden los cambios que has hecho.',
        buttons: ['Salir', 'Quedarme'],
        defaultId: 1,
        cancelId: 1,
      });
      v.preguntando = false;
      if (r === 0) e.preventDefault();
      else v.queda?.();
    });
    // La página se cierra a sí misma (pagos, inicio de sesión): Chromium solo avisa, hay que hacerlo.
    wc.on('close', () => {
      if (!wc.isDestroyed()) wc.close();
    });
    wc.on('destroyed', () => {
      const v = mia();
      deWC.delete(wc);
      v.quita(p);
    });
    // Al cerrar, Chromium aún manda avisos sueltos cuando la ventana ya no está.
    const si = f => (_, x) => {
      const v = mia();
      if (!v.w.isDestroyed()) f(v, x);
    };
    wc.on(
      'enter-html-full-screen',
      si(v => v.pantallaCompleta(true)),
    );
    wc.on(
      'leave-html-full-screen',
      si(v => v.pantallaCompleta(false)),
    );
    wc.on(
      'found-in-page',
      si((v, r) => v.alPanel({ encontrado: [r.activeMatchOrdinal, r.matches] })),
    );
    wc.on(
      'zoom-changed',
      si((v, s) => v.zoom(s === 'in' ? 1 : -1)),
    );
    wc.on(
      'update-target-url',
      si((v, u) => v.w.webContents.send('enlace', u)),
    );
    wc.on(
      'context-menu',
      si((v, c) => v.menuPagina(p, c)),
    );
  }
  pantallaCompleta(si) {
    if (this.completa === si) return;
    this.completa = si;
    if (si) {
      this.yaCompleta = this.w.isFullScreen();
      this.w.setFullScreen(true);
    } else {
      if (!this.yaCompleta) this.w.setFullScreen(false);
      if (this.wc?.isCurrentlyAudible !== undefined)
        this.wc?.executeJavaScript('document.fullscreenElement&&document.exitFullscreen()').catch(() => {});
    }
    this.coloca();
    this.pinta();
  }
  zoom(n) {
    const wc = this.wc;
    if (!wc) return;
    wc.setZoomLevel(n ? Math.max(-6, Math.min(8, wc.getZoomLevel() + n * 0.5)) : 0);
    this.avisa('Zoom: ' + Math.round(wc.getZoomFactor() * 100) + ' %');
    this.pinta();
  }

  /// Las herramientas para desarrolladores. Cerradas cuando aún se están abriendo, a veces se caía el motor entero.
  herramientas() {
    const wc = this.wc;
    if (!wc) return;
    if (!wc.isDevToolsOpened()) {
      this.abriendo.add(wc);
      // El aviso llega desde dentro de su apertura: se espera un poco a que acabe del todo.
      wc.once('devtools-opened', () => setTimeout(() => this.abriendo.delete(wc), 300));
      return wc.openDevTools();
    }
    if (!this.abriendo.has(wc)) return wc.closeDevTools();
    // Pedido mientras se abren: se cierran en cuanto se pueda.
    const reloj = setInterval(() => {
      if (!wc.isDestroyed() && this.abriendo.has(wc)) return;
      clearInterval(reloj);
      if (!wc.isDestroyed()) wc.closeDevTools();
    }, 100);
  }

  // --- barra ---
  pinta() {
    if (!this.pendiente) {
      this.pendiente = true;
      setImmediate(() => {
        this.pendiente = false;
        try {
          this.pintaYa();
        } catch (e) {
          // Se puede cerrar mientras se pinta, y entonces ya no hay nada que pintar.
          if (!this.w.isDestroyed()) throw e;
        }
      });
    }
  }
  pintaYa() {
    if (this.w.isDestroyed()) return;
    const p = this.actual,
      h = this.wc?.navigationHistory,
      o = p && D.origen(p.url),
      d = D.datos();
    this.w.setTitle(
      this.web
        ? p?.titulo || this.web.nombre
        : (p?.titulo || 'Nueva pestaña') +
            (this.tor ? ' — Ruster (Tor)' : this.privada ? ' — Ruster (privada)' : ' — Ruster'),
    );
    const avance = Ventana.avance(this);
    if (avance !== this.avanceVisto) {
      this.avanceVisto = avance;
      this.w.setProgressBar(avance === null ? -1 : avance < 0 ? (process.platform === 'win32' ? 2 : 0) : avance);
    } // En la barra de tareas o el Dock.
    this.w.webContents.send('estado', {
      pestanas: this.pestanas.map(x => ({
        id: x.id,
        titulo: x.titulo || (x.url === INICIO ? 'Nueva pestaña' : x.url.replace(/^https?:\/\/(www\.)?/, '')),
        icono: x.icono,
        cargando: x.cargando,
        suena: x.suena,
        mudo: x.mudo,
      })),
      tor: this.tor ? T.texto() : null,
      actual: p?.id,
      url: !p || p.url === INICIO ? '' : p.url,
      atras: h?.canGoBack(),
      adelante: h?.canGoForward(),
      cargando: p?.cargando,
      interna: !!p && !o,
      segura: p?.url.startsWith('https:') && !this.avisada(p),
      web: this.web && (p?.titulo || this.web.nombre),
      bajar: !this.emergente && Ventana.bajable(p?.url || '', false, p),
      escudo: E.encendido(p?.url || ''),
      quitados: p?.quitados || 0,
      listas: E.avisoListas(),
      favorita: d.favoritos.some(f => f.url === p?.url),
      barra: this.verBarra() ? d.favoritos.map(f => ({ ...f, icono: iconoDe(f.url) })) : null,
      claude: !!this.claude,
      maximizada: this.w.isMaximized(),
      completa: this.completa,
      enfocada: this.w.isFocused(),
      bajando: abrirDescargas(this).filter(x => x.estado === 'progressing').length,
      avance,
      hecho: this.hecho || 0,
    });
  }
  avisada(p) {
    return Ventana.confiadas.has(D.huesped(p.url));
  }
  enfocaBarra() {
    if (this.emergente) return;
    this.w.webContents.focus();
    this.w.webContents.send('enfoca');
  }
  /// Una web de la lista privada, escrita en otra clase de ventana, se abre en la suya. De Tor nunca se baja a incógnito.
  porLista(u) {
    const x = !this.web && D.datos().mayores === true && D.deLista(u);
    if (!x || (x.modo === 'tor' ? this.tor : this.privada)) return null;
    const n = abreComo(u, x.modo);
    n.avisa(x.modo === 'tor' ? 'Se abre con Tor: está en tu lista' : 'Se abre de incógnito: está en tu lista');
    return n;
  }
  ir(t) {
    if (/^magnet:/i.test(t.trim())) {
      this.cierraPanel();
      return Ventana.magnet?.(this, t.trim());
    }
    const u = D.direccion(t, this.tor);
    if (!u || !this.actual) return;
    const supuesta = u.startsWith('https:') && !/^https:/i.test(t.trim()) && !u.includes('?q=') ? u : null;
    this.cierraPanel();
    const otra = this.porLista(u);
    if (otra) {
      otra.actual.supuesta = supuesta;
      return this.pinta();
    }
    this.actual.supuesta = supuesta;
    this.carga(this.actual, u);
    this.wc.focus();
    this.pinta();
  }
  atras() {
    const h = this.wc?.navigationHistory;
    if (!h?.canGoBack()) return;
    const i = h.getActiveIndex(),
      e = h.getEntryAtIndex(i)?.url.startsWith('ruster://error/');
    if (e && i > 1) h.goToIndex(i - 2);
    else h.goBack();
  }
  recarga(todo) {
    const wc = this.wc;
    if (!wc) return;
    {
      const p = this.actual,
        r = p.recargada,
        t = Date.now();
      p.recargada = { url: p.url, t, n: r?.url === p.url && t - r.t < 60e3 ? r.n + 1 : 1 };
    }
    if (wc.getURL().startsWith('ruster://error/')) this.carga(this.actual, this.actual.url);
    else todo ? wc.reloadIgnoringCache() : wc.reload();
  }
  favorito() {
    const d = D.datos(),
      p = this.actual;
    if (!p || !D.origen(p.url)) return;
    const i = d.favoritos.findIndex(f => f.url === p.url);
    if (i >= 0) d.favoritos.splice(i, 1);
    else d.favoritos.push({ url: p.url, titulo: p.titulo || p.url });
    D.guardar();
    todas();
  }
  abreInterna(u) {
    const y = this.pestanas.find(p => p.url.startsWith(u));
    if (y) this.elige(y);
    else if (this.actual?.url === INICIO) this.carga(this.actual, u);
    else this.nueva(u);
  }
  panelClaude() {
    if (this.claude) {
      const c = this.claude;
      this.claude = null;
      this.w.contentView.removeChildView(c);
      c.webContents.close();
    } else {
      this.claude = new WebContentsView({ webPreferences: { ...PREF, session: this.ses } });
      const wc = this.claude.webContents;
      deWC.set(wc, { v: this });
      this.teclas(wc);
      this.w.contentView.addChildView(this.claude, 0);
      P.espera(this.ses).then(() => {
        if (!wc.isDestroyed()) wc.loadURL('https://claude.ai/new').catch(() => {});
      });
      wc.setWindowOpenHandler(d => {
        if (/^https?:/.test(d.url)) this.nueva(d.url);
        return { action: 'deny' };
      });
      wc.on('context-menu', (_, c) => this.menuPagina(null, c, wc));
    }
    this.coloca();
    this.pinta();
  }

  // --- panel: sugerencias, escudo, descargas, buscar y preguntas de las webs ---
  abre(tipo, datos = {}) {
    if (this.abierto?.tipo === 'torrent' && tipo !== 'torrent') this.mirando?.cancela();
    this.abierto = { tipo, datos };
    this.muestra();
    if (!['sugerencias', 'aviso', 'defecto'].includes(tipo)) this.panel.webContents.focus();
  }
  cierraPanel(tipos) {
    if (this.abierto && (!tipos || tipos.includes(this.abierto.tipo))) {
      if (this.abierto.tipo === 'buscar') this.wc?.stopFindInPage('keepSelection');
      if (this.abierto.tipo === 'torrent') this.mirando?.cancela();
      this.abierto = null;
      this.muestra();
    }
  }
  avisa(texto, boton) {
    if (this.w.isDestroyed()) return;
    const a = { tipo: 'aviso', datos: { texto, boton: boton?.texto }, hacer: boton?.hacer };
    if (this.abierto && this.abierto.tipo !== 'aviso') return;
    this.abierto = a;
    this.muestra();
    setTimeout(
      () => {
        if (this.abierto === a) {
          this.abierto = null;
          this.muestra();
        }
      },
      boton ? 12000 : 2500,
    );
  }
  /// Pregunta de una web; responde `null` si se cierra o se cambia de página.
  pide(p, tipo, datos, sigue) {
    return new Promise(s => {
      if (p.pedidos.length > 8) return s(null);
      const x = {
        tipo,
        datos,
        sigue,
        fin: r => {
          p.pedidos = p.pedidos.filter(y => y !== x);
          s(r);
          deWC.get(p.vista?.webContents)?.v.muestra();
        },
      };
      p.pedidos.push(x);
      const v = deWC.get(p.vista?.webContents)?.v;
      if (v) {
        v.muestra();
        if (v.actual === p && !['permiso', 'guardar-clave'].includes(tipo)) v.panel.webContents.focus();
      }
    });
  }
  muestra() {
    if (this.w.isDestroyed()) return;
    this.colocaBanda();
    const x = this.abierto || this.actual?.pedidos[0];
    this.enPanel = x;
    if (!x) {
      if (this.panel.webContents.isFocused()) this.wc?.focus();
      this.medida = null;
      this.panel.setVisible(false);
      return this.alPanel(null);
    }
    const [an, al] = this.w.getContentSize();
    this.alPanel({ tipo: x.tipo, datos: x.datos, ancho: an, alto: al - (this.completa ? 0 : this.web ? 40 : 82) });
  }
  alPanel(d) {
    if (!this.panel.webContents.isDestroyed()) this.panel.webContents.send('panel', d);
  }
  colocaPanel() {
    const m = this.medida,
      x = this.enPanel;
    if (!m || !x) return;
    const [w, h] = this.w.getContentSize(),
      a = this.completa ? 0 : this.web ? 40 : 82,
      an = Math.min(m.w, w),
      al = Math.min(m.h, h - a);
    const izq =
      {
        sugerencias: Math.min(m.x ?? 120, w - an),
        aviso: (w - an) >> 1,
        permiso: 90,
        escudo: w - an - 90,
        menu: w - an,
        descargas: w - an - 40,
        bajar: w - an - 80,
        avanzada: w - an - 40,
        lista: w - an - 40,
        torrent: w - an - 40,
        buscar: w - an - 60,
        'guardar-clave': w - an - 60,
      }[x.tipo] ?? (w - an) >> 1;
    this.panel.setBounds({ x: Math.max(0, izq), y: x.tipo === 'aviso' ? h - al - 16 : a, width: an, height: al });
    this.panel.setVisible(true);
  }

  // --- menús ---
  menuPagina(p, c, wc = p.vista.webContents) {
    const m = [],
      sep = () => {
        if (m.length && m.at(-1).type !== 'separator') m.push({ type: 'separator' });
      },
      web = /^https?:/.test(c.linkURL);
    if (web) {
      m.push(
        { label: 'Abrir enlace en una pestaña nueva', click: () => this.nueva(c.linkURL, { delante: false, tras: p }) },
        {
          label: 'Abrir enlace en una ventana nueva',
          click: () => new Ventana({ privada: this.privada }).nueva(c.linkURL),
        },
      );
      if (!this.privada)
        m.push(
          { label: 'Abrir enlace en una ventana privada', click: () => privada(c.linkURL) },
          { label: 'Abrir enlace en una ventana con Tor', click: () => conTor(c.linkURL) },
        );
      sep();
      m.push(
        {
          label: 'Guardar enlace como…',
          click: () => {
            wc.session.rusterPreguntar = c.linkURL;
            wc.downloadURL(c.linkURL);
          },
        },
        { label: 'Copiar dirección del enlace', click: () => clipboard.writeText(c.linkURL) },
      );
      sep();
    } else if (c.linkURL) {
      m.push({ label: 'Copiar enlace', click: () => clipboard.writeText(c.linkURL.replace(/^(mailto|tel):/, '')) });
      sep();
    }
    if (c.mediaType === 'image') {
      m.push(
        {
          label: 'Abrir imagen en una pestaña nueva',
          enabled: /^(https?|data):/.test(c.srcURL),
          click: () => this.nueva(c.srcURL, { tras: p }),
        },
        {
          label: 'Guardar imagen como…',
          click: () => {
            wc.session.rusterPreguntar = c.srcURL;
            wc.downloadURL(c.srcURL);
          },
        },
        { label: 'Copiar imagen', click: () => wc.copyImageAt(c.x, c.y) },
        { label: 'Copiar dirección de la imagen', click: () => clipboard.writeText(c.srcURL) },
      );
      sep();
    }
    if (c.isEditable) {
      if (c.misspelledWord) {
        for (const s of c.dictionarySuggestions.slice(0, 5))
          m.push({ label: s, click: () => wc.replaceMisspelling(s) });
        m.push({
          label: 'Añadir al diccionario',
          click: () => wc.session.addWordToSpellCheckerDictionary(c.misspelledWord),
        });
        sep();
      }
      m.push(
        { label: 'Deshacer', role: 'undo' },
        { label: 'Rehacer', role: 'redo' },
        { type: 'separator' },
        { label: 'Cortar', role: 'cut', enabled: c.editFlags.canCut },
        { label: 'Copiar', role: 'copy', enabled: c.editFlags.canCopy },
        { label: 'Pegar', role: 'paste' },
        { label: 'Pegar sin formato', role: 'pasteAndMatchStyle' },
        { label: 'Seleccionar todo', role: 'selectAll' },
      );
      sep();
    } else if (c.selectionText.trim()) {
      const s = c.selectionText.trim(),
        corto = s.length > 24 ? s.slice(0, 24) + '…' : s;
      m.push(
        { label: 'Copiar', role: 'copy' },
        { label: `Buscar «${corto.replace(/&/g, '&&')}»`, click: () => this.nueva(D.busca(s, this.tor), { tras: p }) },
      );
      sep();
    }
    if (p && !c.linkURL && c.mediaType === 'none' && !c.isEditable && !c.selectionText) {
      m.push(
        { label: 'Atrás', enabled: wc.navigationHistory.canGoBack(), click: () => this.atras() },
        {
          label: 'Adelante',
          enabled: wc.navigationHistory.canGoForward(),
          click: () => wc.navigationHistory.goForward(),
        },
        { label: 'Recargar', click: () => this.recarga() },
        { type: 'separator' },
        { label: 'Guardar como…', click: () => this.guardaPagina() },
        { label: 'Imprimir…', click: () => wc.print() },
        {
          label: 'Ver código fuente',
          enabled: /^https?:/.test(wc.getURL()),
          click: () => this.nueva('view-source:' + wc.getURL(), { tras: p }),
        },
      );
      sep();
    }
    m.push({ label: 'Inspeccionar', click: () => wc.inspectElement(c.x, c.y) });
    Menu.buildFromTemplate(m).popup({ window: this.w });
  }
  menuPestana(p) {
    const otras = [...ventanas].filter(v => v !== this && v.privada === this.privada && !v.emergente);
    Menu.buildFromTemplate([
      { label: 'Recargar', click: () => p.vista?.webContents.reload() },
      { label: 'Duplicar', click: () => this.nueva(p.url, { tras: p }) },
      {
        label: p.mudo ? 'Activar el sonido' : 'Silenciar',
        enabled: !!p.vista,
        click: () => {
          p.mudo = !p.mudo;
          p.vista.webContents.setAudioMuted(p.mudo);
          this.pinta();
        },
      },
      { type: 'separator' },
      {
        label: 'Mover a una ventana nueva',
        enabled: this.pestanas.length > 1,
        click: () => this.lleva(p, new Ventana({ privada: this.privada })),
      },
      ...otras.map(v => ({
        label: 'Mover a «' + (v.actual?.titulo || 'Nueva pestaña').slice(0, 30) + '»',
        click: () => this.lleva(p, v),
      })),
      { type: 'separator' },
      { label: 'Cerrar', click: () => this.cierra(p) },
      {
        label: 'Cerrar las demás',
        enabled: this.pestanas.length > 1,
        click: () => this.pestanas.filter(x => x !== p).forEach(x => this.cierra(x)),
      },
      {
        label: 'Cerrar las de la derecha',
        click: () => this.pestanas.slice(this.pestanas.indexOf(p) + 1).forEach(x => this.cierra(x)),
      },
      { label: 'Volver a abrir la cerrada', enabled: !!this.cerradas.length, click: () => this.reabre() },
    ]).popup({ window: this.w });
  }
  menuFavorito(i) {
    const f = D.datos().favoritos,
      x = f[i];
    if (!x) return;
    const mueve = n => {
      f.splice(i, 1);
      f.splice(i + n, 0, x);
      D.guardar();
      todas();
    };
    Menu.buildFromTemplate([
      { label: 'Abrir en una pestaña nueva', click: () => this.nueva(x.url) },
      { label: 'Abrir en una ventana privada', click: () => privada(x.url) },
      { type: 'separator' },
      { label: 'Mover a la izquierda', enabled: i > 0, click: () => mueve(-1) },
      { label: 'Mover a la derecha', enabled: i < f.length - 1, click: () => mueve(1) },
      { type: 'separator' },
      { label: 'Editar…', click: () => this.abreInterna('ruster://favoritos/') },
      {
        label: 'Quitar',
        click: () => {
          f.splice(i, 1);
          D.guardar();
          todas();
        },
      },
    ]).popup({ window: this.w });
  }
  /// Va en el panel y no en un menú del sistema: esos no dicen cuánto miden y se salían de la ventana.
  menuPrincipal() {
    if (this.abierto?.tipo === 'menu' || Date.now() - this.menuCerrado < 250) return this.cierraPanel(['menu']);
    const a = (texto, tecla, hacer, mas) => ({ texto, tecla: tecla && atajo(tecla), hacer, ...mas }),
      sep = { sep: true };
    this.menu = [
      a('Nueva pestaña', 'CmdOrCtrl+T', () => this.nueva()),
      a('Nueva ventana', 'CmdOrCtrl+N', () => new Ventana().nueva()),
      a('Nueva ventana privada', 'CmdOrCtrl+Shift+N', () => privada()),
      a('Nueva ventana privada con Tor', 'Alt+Shift+N', () => conTor()),
      a('Volver a abrir la cerrada', 'CmdOrCtrl+Shift+T', () => this.reabre(), { no: !this.cerradas.length }),
      sep,
      a('Historial', MAC ? 'Cmd+Y' : 'Ctrl+H', () => this.abreInterna('ruster://historial/')),
      a('Favoritos', 'CmdOrCtrl+Shift+O', () => this.abreInterna('ruster://favoritos/')),
      a('Barra de favoritos', 'CmdOrCtrl+Shift+B', () => this.cambiaBarra(), { si: !!D.datos().barra }),
      a('Descargas', MAC ? 'Alt+Cmd+L' : 'Ctrl+J', () => this.abreInterna('ruster://descargas/')),
      a('Contraseñas', undefined, () => this.abreInterna('ruster://claves/')),
      sep,
      { texto: 'Zoom', zoom: this.porciento() },
      a('Pantalla completa', MAC ? 'Ctrl+Cmd+F' : 'F11', () => this.w.setFullScreen(!this.w.isFullScreen())),
      a('Buscar en la página…', 'CmdOrCtrl+F', () => this.abre('buscar')),
      sep,
      a('Imprimir…', 'CmdOrCtrl+P', () => this.wc?.print()),
      a('Guardar como PDF…', undefined, () => this.guardaPDF()),
      a('Guardar página como…', 'CmdOrCtrl+S', () => this.guardaPagina()),
      ...(Ventana.bajable(this.actual?.url || '', true)
        ? [
            a('Bajar música o vídeo de esta página…', undefined, () =>
              this.abre('bajar', { titulo: this.actual.titulo }),
            ),
          ]
        : []),
      a('Panel de Claude', undefined, () => this.panelClaude(), { si: !!this.claude }),
      a('Herramientas para desarrolladores', MAC ? 'Alt+Cmd+I' : 'F12', () => this.herramientas()),
      sep,
      a('Ajustes', 'CmdOrCtrl+,', () => this.abreInterna('ruster://ajustes/')),
      a('Salir', MAC ? 'Cmd+Q' : undefined, () => Ventana.salir()),
    ];
    this.abre('menu', { lista: this.menu.map(({ hacer, ...x }) => x) });
  }
  porciento() {
    return Math.round((this.wc?.getZoomFactor() || 1) * 100) + ' %';
  }
  /// Lo elegido en el menú. El zoom lo deja abierto, para darle varias veces.
  menuHace(x) {
    if (this.abierto?.tipo !== 'menu') return;
    if (x?.zoom !== undefined) {
      this.zoom(Math.sign(+x.zoom) || 0);
      return this.alPanel({ zoom: this.porciento() });
    }
    const h = this.menu[x];
    if (!h?.hacer || h.no) return;
    this.cierraPanel();
    h.hacer();
  }
  cambiaBarra() {
    D.datos().barra = !D.datos().barra;
    D.guardar();
    for (const v of ventanas) v.coloca();
    todas();
  }
  reabre() {
    const x = this.cerradas.pop();
    if (x) this.nueva(x.url);
  }
  nombre(ext) {
    return (
      (this.actual?.titulo || 'pagina')
        .replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ')
        .trim()
        .slice(0, 120) + ext
    );
  }
  async guardaPagina() {
    const wc = this.wc,
      r = await dialog.showSaveDialog(this.w, {
        defaultPath: path.join(Ventana.carpetaDescargas(this.privada), this.nombre('.html')),
      });
    if (r.filePath)
      wc.savePage(r.filePath, 'HTMLComplete').then(
        () => this.avisa('Página guardada'),
        () => this.avisa('No se ha podido guardar'),
      );
  }
  async guardaPDF() {
    const wc = this.wc,
      r = await dialog.showSaveDialog(this.w, {
        defaultPath: path.join(Ventana.carpetaDescargas(this.privada), this.nombre('.pdf')),
      });
    if (r.filePath)
      try {
        require('fs').writeFileSync(r.filePath, await wc.printToPDF({ printBackground: true }));
        this.avisa('PDF guardado', { texto: 'Abrir', hacer: () => shell.openPath(r.filePath) });
      } catch {
        this.avisa('No se ha podido crear el PDF');
      }
  }

  // --- teclado: las mismas teclas que Chrome ---
  teclas(wc) {
    wc.on('before-input-event', (e, i) => {
      if (i.type !== 'keyDown') return;
      const v = deWC.get(wc)?.v || this,
        c = MAC ? i.meta : i.control,
        k = i.key.length === 1 ? i.key.toLowerCase() : i.key,
        s = i.shift,
        l = v.pestanas,
        n = l.indexOf(v.actual);
      const salta = d => v.elige(l[(n + d + l.length) % l.length]);
      let f;
      if (i.alt && s && !c && i.code === 'KeyN') f = () => conTor();
      else if (i.control && k === 'Tab') f = () => salta(s ? -1 : 1);
      else if (c && !i.alt) {
        f = {
          t: s ? () => v.reabre() : () => v.nueva(),
          w: s ? () => v.w.close() : () => v.actual && v.cierra(v.actual),
          n: s ? () => privada() : () => new Ventana().nueva(),
          l: () => v.enfocaBarra(),
          r: () => v.recarga(s),
          f: () => v.abre('buscar'),
          p: () => v.wc?.print(),
          s: s ? null : () => v.guardaPagina(),
          d: () => v.favorito(),
          0: () => v.zoom(0),
          '+': () => v.zoom(1),
          '=': () => v.zoom(1),
          '-': () => v.zoom(-1),
          PageDown: () => salta(1),
          PageUp: () => salta(-1),
          ',': () => v.abreInterna('ruster://ajustes/'),
        }[k];
        if (!f && s)
          f = {
            b: () => v.cambiaBarra(),
            o: () => v.abreInterna('ruster://favoritos/'),
            i: () => v.herramientas(),
          }[k];
        if (!f && !s)
          f = MAC
            ? {
                y: () => v.abreInterna('ruster://historial/'),
                '[': () => v.atras(),
                ']': () => v.wc?.navigationHistory.goForward(),
                q: () => Ventana.salir(),
              }[k]
            : {
                h: () => v.abreInterna('ruster://historial/'),
                j: () => v.abreInterna('ruster://descargas/'),
                u: () => v.wc && v.nueva('view-source:' + v.wc.getURL(), { tras: v.actual }),
                k: () => v.enfocaBarra(),
              }[k];
        if (!f && /^[1-9]$/.test(k)) f = () => v.elige(k === '9' ? l.at(-1) : l[k - 1]);
      } else if (i.alt && !i.control && !i.meta && !MAC)
        f = {
          ArrowLeft: () => v.atras(),
          ArrowRight: () => v.wc?.navigationHistory.goForward(),
          Home: () => v.ir(INICIO),
          d: () => v.enfocaBarra(),
        }[k];
      else if (MAC && i.meta && i.alt)
        f = { i: () => v.herramientas(), l: () => v.abreInterna('ruster://descargas/') }[k];
      else if (!i.alt && !i.control && !i.meta)
        f = {
          F5: () => v.recarga(s),
          F11: () => v.w.setFullScreen(!v.w.isFullScreen()),
          F12: () => v.herramientas(),
          F6: () => v.enfocaBarra(),
          F3: () => v.abre('buscar'),
        }[k];
      if (
        f &&
        !(v.emergente && ['t', 'T'].includes(i.key)) &&
        !(v.web && (c || i.alt) && ['n', 'l', 'k', 'h', 'j', 'd', 'b', 'o', ',', 'Home'].includes(k))
      ) {
        e.preventDefault();
        f();
      }
    });
  }
}
Ventana.confiadas = new Set();

// Los iconos de los favoritos y de las webs más visitadas se guardan, para que la barra no salga con letras grises al abrir.
const archivoIconos = () => path.join(D.carpeta(), 'iconos.json'),
  guardados = {};
let relojIconos;
const iconoDe = u => iconos.get(D.origen(u)) || guardados[D.huesped(u)]?.d || '';
function recuerda(o, d) {
  iconos.set(o, d);
  const h = D.huesped(o);
  if (guardados[h]?.d === d || d.length > 80000) return;
  guardados[h] = { d, t: Date.now() };
  relojIconos ||= setTimeout(guardaIconos, 3000);
}
function guardaIconos() {
  relojIconos = null;
  const s = new Set([...D.datos().favoritos.map(f => f.url), ...D.frecuentes()].map(D.huesped));
  try {
    fs.writeFileSync(
      archivoIconos() + '.tmp',
      JSON.stringify(Object.fromEntries(Object.entries(guardados).filter(([h]) => s.has(h)))),
      { mode: 0o600 },
    );
    fs.renameSync(archivoIconos() + '.tmp', archivoIconos());
  } catch (e) {
    console.error('Iconos:', e.message);
  }
}
/// Al borrar el historial solo quedan los de los favoritos.
function olvidaIconos() {
  const s = new Set(D.datos().favoritos.map(f => D.huesped(f.url)));
  for (const h in guardados) if (!s.has(h)) delete guardados[h];
  iconos.clear();
  guardaIconos();
}
const pidiendo = new Set();
/// El que venía en el archivo de favoritos.
const ponIcono = (u, d) => {
  const o = D.origen(u);
  if (o && !iconoDe(o)) recuerda(o, d);
};
/// Al arrancar se leen los guardados, y a los favoritos que no tengan se les pide el suyo una vez al día como mucho.
/// Recién importados se piden todos en el momento y varios a la vez, para que salgan con su color sin tener que entrar en cada web.
async function traeIconos(ya) {
  if (!ya)
    try {
      Object.assign(guardados, JSON.parse(fs.readFileSync(archivoIconos(), 'utf8')));
    } catch {}
  if (Object.keys(guardados).some(h => D.reservada('https://' + h))) guardaIconos();
  todas();
  const s = session.defaultSession;
  const cola = [
    ...new Set(
      D.datos()
        .favoritos.map(f => D.origen(f.url))
        .filter(Boolean),
    ),
  ].filter(o => !iconoDe(o) && !pidiendo.has(o) && (ya || Date.now() - (guardados[D.huesped(o)]?.t || 0) > 864e5));
  cola.forEach(o => pidiendo.add(o));
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let o; (o = cola.shift());)
        await uno(o)
          .catch(() => {})
          .finally(() => pidiendo.delete(o));
    }),
  );
  async function uno(o) {
    const h = D.huesped(o);
    let l = [];
    try {
      const r = await s.fetch(o + '/', { signal: AbortSignal.timeout(8000), credentials: 'omit' }),
        t = (await r.text()).slice(0, 300000);
      l = [...t.matchAll(/<link\b[^>]*>/gi)]
        .map(x => x[0])
        .filter(x => /rel\s*=\s*["']?[^"'>]*\bicon\b/i.test(x))
        .map(x => (/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(x) || []).slice(1).find(Boolean))
        .filter(Boolean)
        .map(x => new URL(x.replace(/&amp;/g, '&'), r.url || o).href);
    } catch {}
    if (await icono([...l.slice(0, 2), o + '/favicon.ico'], s, o)) todas();
    else {
      guardados[h] = { d: '', t: Date.now() };
      relojIconos ||= setTimeout(guardaIconos, 3000);
    }
  }
}

/// El icono se baja con la sesión de su pestaña, para no mezclar la privada con la normal.
async function icono(l, ses, o) {
  for (const u of l.slice(0, 3)) {
    if (u.startsWith('data:image/')) return u.length < 60000 ? u : '';
    if (iconos.has(u)) {
      if (o && ses === session.defaultSession) recuerda(o, iconos.get(u));
      return iconos.get(u);
    }
    try {
      const r = await ses.fetch(u, { signal: AbortSignal.timeout(8000) }),
        t = (r.headers.get('content-type') || '').split(';')[0],
        b = Buffer.from(await r.arrayBuffer());
      if (
        !r.ok ||
        b.length > 300000 ||
        !b.length ||
        !(t.startsWith('image/') || (/\.ico$/.test(new URL(u).pathname) && !t.startsWith('text/')))
      )
        continue;
      const d = `data:${t.startsWith('image/') ? t : 'image/x-icon'};base64,` + b.toString('base64');
      if (iconos.size > 600) iconos.clear();
      if (ses === session.defaultSession) {
        iconos.set(u, d);
        if (o) recuerda(o, d);
      }
      return d;
    } catch {}
  }
  return '';
}
const todas = () => {
  for (const v of ventanas) v.pinta();
};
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
const abreComo = (u, modo) => (modo === 'tor' ? conTor(u) : privada(u));
function guardaSesion() {
  const l = [...ventanas]
    .filter(v => !v.privada && !v.emergente && !v.cerrando)
    .flatMap(v =>
      v.pestanas.filter(p => D.origen(p.url) && !D.reservada(p.url)).map(p => ({ url: p.url, titulo: p.titulo })),
    );
  if (l.length || [...ventanas].some(v => !v.privada && !v.cerrando)) {
    D.datos().sesion = l;
    D.guardar();
  }
}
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
  INICIO,
  conecta: o => ({ preparaSesion, abrirDescargas, alCerrarUltima } = o),
};
