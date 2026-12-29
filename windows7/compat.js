'use strict';
// Solo en la edición para Windows 7: su último motor oficial es Electron 22 (Chromium 108). Aquí se le pone lo que Ruster usa de los nuevos.
const e = require('electron'),
  path = require('path'),
  { app, BrowserView, BrowserWindow, net } = e;
// Este motor ya trae hechas estas funciones, pero apagadas: en Chrome se encendieron un poco después. Las piden muchas webs para dejar entrar.
app.commandLine.appendSwitch('js-flags', '--harmony-rab-gsab --harmony-change-array-by-copy');
app.commandLine.appendSwitch('enable-blink-features', 'CSSColor4,CSSTrigonometricFunctions,MathMLCore');
const define = (o, k, v) => Object.defineProperty(o, k, { configurable: true, ...v });

// --- una vista por pestaña, sobre BrowserView ---
const hijas = new WeakMap(),
  lista = w => {
    if (!hijas.has(w)) hijas.set(w, []);
    return hijas.get(w);
  };
/// Deja las vistas visibles puestas en su orden: la última, encima.
function ordena(w) {
  if (w.isDestroyed()) return;
  const puestas = w.getBrowserViews(),
    l = lista(w).filter(v => v.visible && !v.webContents.isDestroyed());
  for (const v of l) {
    if (!puestas.includes(v.bv)) {
      w.addBrowserView(v.bv);
      if (v.b) v.bv.setBounds(v.b);
    }
  }
  if (l.length > 1) for (const v of l.slice(1)) w.setTopBrowserView(v.bv);
}
class WebContentsView {
  constructor(o = {}) {
    this.bv = new BrowserView(o);
    this.webContents = this.bv.webContents;
    this.visible = true;
    this.b = null;
    if (o.webPreferences) this.webContents.suPref = o.webPreferences;
    this.webContents.suelta = () => {
      const w = this.w;
      if (w && !w.isDestroyed()) w.contentView.removeChildView(this);
    };
  }
  setBounds(b) {
    this.b = b;
    if (!this.webContents.isDestroyed()) this.bv.setBounds(b);
  }
  getBounds() {
    return this.b || { x: 0, y: 0, width: 0, height: 0 };
  }
  getVisible() {
    return this.visible;
  }
  setBackgroundColor(c) {
    this.bv.setBackgroundColor(c);
  }
  setVisible(v) {
    if (this.visible === v) return;
    this.visible = v;
    const w = this.w;
    if (!w || w.isDestroyed()) return;
    if (v) ordena(w);
    else if (!this.webContents.isDestroyed()) w.removeBrowserView(this.bv);
  }
}
define(BrowserWindow.prototype, 'contentView', {
  get() {
    const w = this;
    return {
      addChildView(v, i) {
        const l = lista(w),
          y = l.indexOf(v);
        if (y >= 0) l.splice(y, 1);
        l.splice(i ?? l.length, 0, v);
        v.w = w;
        ordena(w);
      },
      removeChildView(v) {
        const l = lista(w),
          y = l.indexOf(v);
        if (y >= 0) l.splice(y, 1);
        v.w = null;
        if (!w.isDestroyed() && !v.webContents.isDestroyed()) w.removeBrowserView(v.bv);
      },
    };
  },
});

// --- fetch y direcciones propias ---
const cabeceras = h => ({
  get: k => {
    k = k.toLowerCase();
    for (const n in h) if (n.toLowerCase() === k) return [].concat(h[n]).join(', ');
    return null;
  },
});
class Response {
  constructor(cuerpo, { status = 200, headers = {} } = {}) {
    this.status = status;
    this.h = headers;
    this.cuerpo = Buffer.from(cuerpo || '');
  }
}
globalThis.Response ||= Response;
globalThis.structuredClone ||= x => require('v8').deserialize(require('v8').serialize(x));
const baja = (ses, url, { method = 'GET', headers = {}, credentials, signal, cache, body } = {}) =>
  new Promise((si, no) => {
    const r = net.request({
        url: String(url),
        method,
        session: ses,
        ...(credentials === 'omit' ? { credentials: 'omit' } : { useSessionCookies: true, credentials: 'include' }),
      }),
      corta = () => {
        no(Error('tiempo agotado'));
        r.abort();
      };
    for (const k in headers) r.setHeader(k, headers[k]);
    if (cache === 'no-store' || cache === 'no-cache') r.setHeader('Cache-Control', cache);
    if (signal?.aborted) return corta();
    signal?.addEventListener('abort', corta, { once: true });
    r.on('error', no);
    r.on('abort', () => no(Error('cortada')));
    r.on('response', x => {
      const l = [];
      x.on('data', b => l.push(b));
      x.on('error', no);
      x.on('aborted', () => no(Error('cortada')));
      x.on('end', () => {
        signal?.removeEventListener('abort', corta);
        const b = Buffer.concat(l),
          s = x.statusCode;
        si({
          ok: s >= 200 && s < 300,
          status: s,
          url: String(url),
          headers: cabeceras(x.headers),
          text: async () => b.toString('utf8'),
          json: async () => JSON.parse(b),
          arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
        });
      });
    });
    r.end(body);
  });
const pide = (ses, url, o) =>
  /^data:/.test(url)
    ? Promise.resolve().then(() => {
        const m = /^data:([^,]*?)(;base64)?,(.*)$/s.exec(url),
          b = Buffer.from(m[2] ? m[3] : decodeURIComponent(m[3]), m[2] ? 'base64' : 'utf8');
        return {
          ok: true,
          status: 200,
          headers: cabeceras({ 'content-type': m[1] }),
          text: async () => b.toString(),
          arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
        };
      })
    : baja(ses, url, o);
app.on('session-created', ses => {
  ses.fetch = (u, o) => pide(ses, u, o);
  const p = ses.protocol;
  define(ses, 'protocol', { value: p });
  p.handle = (esquema, f) =>
    p.registerBufferProtocol(esquema, async (r, da) => {
      try {
        const x = await f({ url: r.url, method: r.method, headers: cabeceras(r.headers) }),
          t = x.h['content-type'] || 'text/plain';
        da({ statusCode: x.status, headers: x.h, mimeType: t.split(';')[0], charset: 'utf-8', data: x.cuerpo });
      } catch (x) {
        console.error(x);
        da({ error: -2 });
      }
    });
});
app.setProxy ||= async () => {};
e.safeStorage.getSelectedStorageBackend ||= () => 'gnome_libsecret';
process.env.ELECTRON_DISABLE_SECURITY_WARNINGS = '1';

// --- lo que cambió en cada página ---
const NIVEL = ['debug', 'info', 'warning', 'error'];
/// En este motor la dirección llega aparte. Sin ella, cada redirección de una web daba un error y Ruster se quedaba parado.
const conDireccion =
  f =>
  (x, u, ...resto) => {
    try {
      x.url = u;
    } catch {}
    return f(x, u, ...resto);
  };
const ARREGLA = {
  // Cerrar la ventana mientras se está destruyendo su última página tira el programa entero: se hace justo después.
  destroyed:
    f =>
    (...x) =>
      setImmediate(() => f(...x)),
  'will-navigate': conDireccion,
  'will-redirect': conDireccion,
  'console-message': f => (x, n, t, l, s) => f({ level: NIVEL[n], message: t, lineNumber: l, sourceId: s }, n, t, l, s),
};
app.prependListener('web-contents-created', (_, wc) => {
  for (const k of ['on', 'once']) {
    const o = wc[k];
    wc[k] = function (n, f) {
      if (n === 'will-frame-navigate')
        return o.call(this, 'will-navigate', (x, u) =>
          f({ url: u, frame: wc.mainFrame, preventDefault: () => x.preventDefault() }),
        );
      return o.call(this, n, ARREGLA[n] ? ARREGLA[n](f) : f);
    };
  }
  define(wc, 'navigationHistory', {
    value: {
      canGoBack: () => wc.canGoBack(),
      canGoForward: () => wc.canGoForward(),
      goBack: () => wc.goBack(),
      goForward: () => wc.goForward(),
      goToIndex: i => wc.goToIndex(i),
      getActiveIndex: () => wc.getActiveIndex(),
      getEntryAtIndex: i => (i === wc.getActiveIndex() ? { url: wc.getURL(), title: wc.getTitle() } : null),
    },
  });
  // Aquí el aviso «close» sale dentro del propio cierre, y contestarle con otro no acabaría nunca: a la segunda se destruye.
  // Un cierre sin preguntar tampoco destruye la vista por sí solo, y se quedaría ocupando memoria.
  {
    const cierra = wc.close,
      fuera = () =>
        setImmediate(() => {
          if (!wc.isDestroyed()) {
            wc.suelta?.();
            wc.destroy();
          }
        });
    let dentro = false;
    wc.close = o => {
      if (dentro) return void fuera();
      dentro = true;
      try {
        cierra.call(wc, o);
      } finally {
        dentro = false;
      }
      if (!o?.waitForBeforeUnload) fuera();
    };
  }
  // Si suena, para el altavoz de la pestaña.
  let suena = false,
    reloj;
  const mira = () => {
    if (wc.isDestroyed()) return clearInterval(reloj);
    const s = wc.isCurrentlyAudible();
    if (s !== suena) {
      suena = s;
      wc.emit('audio-state-changed', { audible: s });
    }
  };
  wc.on('media-started-playing', () => {
    clearInterval(reloj);
    reloj = setInterval(mira, 700);
    reloj.unref?.();
  });
  wc.on('media-paused', () => setTimeout(mira, 1500));
  wc.on('destroyed', () => clearInterval(reloj));
  // Las ventanas que abre una web van a una pestaña nuestra, y conservan la relación con quien las abrió.
  let crea = null;
  const pone = wc.setWindowOpenHandler;
  wc.setWindowOpenHandler = f =>
    pone.call(wc, d => {
      crea = null;
      const r = f(d);
      if (r?.action !== 'allow') return { action: 'deny' };
      crea = r.createWindow;
      return {
        action: 'allow',
        outlivesOpener: true,
        overrideBrowserWindowOptions: { webPreferences: { ...wc.suPref } },
      };
    });
  for (const k of ['-new-window', '-add-new-contents']) wc.removeAllListeners(k);
  const medida = (t, k) => +(new RegExp('(?:^|,)\\s*' + k + '\\s*=\\s*(\\d+)').exec(t || '') || [])[1] || undefined;
  wc.on('-add-new-contents', (x, hija, donde, gesto, iz, ar, an, al, url, nombre, ref, f) => {
    const c = crea;
    crea = null;
    if (!c) return x.preventDefault();
    c({ webContents: hija, width: medida(f, 'width') || an, height: medida(f, 'height') || al, webPreferences: {} });
  });
  wc.on('-new-window', (x, url, frameName, disposition, features, referrer, postData) => {
    crea = null;
    const d = { url, frameName, features, referrer, disposition, postBody: postData ? { data: postData } : undefined };
    wc._callWindowOpenHandler(x, d);
    const c = crea;
    crea = null;
    if (x.defaultPrevented || !c) return;
    const n = c({
      width: medida(features, 'width'),
      height: medida(features, 'height'),
      webPreferences: { ...wc.suPref },
    });
    n.loadURL(url, {
      httpReferrer: referrer,
      ...(postData ? { postData, extraHeaders: 'content-type: application/x-www-form-urlencoded' } : {}),
    }).catch(() => {});
  });
});

// --- las piezas que Windows 7 no trae van en «herramientas» ---
if (process.platform === 'win32') {
  const k = Object.keys(process.env).find(k => /^path$/i.test(k)) || 'Path';
  process.env[k] = path.join(process.resourcesPath, 'herramientas') + ';' + (process.env[k] || '');
}

module.exports = { WebContentsView };

// --- borrar por web: aquí solo se puede dirección a dirección ---
app.whenReady().then(() => {
  const P = Object.getPrototypeOf(e.session.defaultSession);
  if (P.clearData) return;
  const NOMBRES = {
    cookies: 'cookies',
    fileSystems: 'filesystem',
    indexedDB: 'indexdb',
    localStorage: 'localstorage',
    serviceWorkers: 'serviceworkers',
    webSQL: 'websql',
  };
  define(P, 'clearData', {
    async value({ dataTypes = Object.keys(NOMBRES), origins, excludeOrigins } = {}) {
      const storages = dataTypes.map(t => NOMBRES[t]).filter(Boolean);
      if (origins) for (const origin of origins) await this.clearStorageData({ origin, storages });
      // Con webs que se conservan no se puede borrar todo lo demás: las cookies las quita quien llama, una a una.
      else if (!excludeOrigins) await this.clearStorageData({ storages });
    },
  });
});
