'use strict';
// Lo que Ruster hace de verdad para las extensiones y la biblioteca no trae: capturar la pestaña, moverla, el panel lateral, entrar
// con una cuenta, descargar… Lo llaman desde inject/extensions/chrome-api.js. Cada una solo llega hasta donde tiene permiso.
const { app, shell, webContents } = require('electron');
const S = require('../windows/shared'),
  Q = require('./permissions'),
  L = require('./limits');

const OPCIONES_PANEL = new Map(), // Extensión → cómo quiere su panel lateral.
  TOCADAS = new Map(), // Extensión → la pestaña donde se ha usado: es lo que da «activeTab».
  BAJADAS = new Map();
let bajada = 1;

const permiso = (e, p) => {
    if (!(e.manifest.permissions || []).includes(p)) throw Error(`Falta el permiso «${p}»`);
  },
  origen = u => {
    try {
      return new URL(u).origin;
    } catch {
      return '';
    }
  },
  suyas = (e, u) => String(u).startsWith(`chrome-extension://${e.id}/`);
/// Se ha usado en esa pestaña: puede verla hasta que cambie de web.
const toca = (id, wc) => wc && !wc.isDestroyed() && TOCADAS.set(id, { wc: wc.id, de: origen(wc.getURL()) });
const tocada = (id, wc) => {
  const t = TOCADAS.get(id);
  return !!t && t.wc === wc.id && t.de === origen(wc.getURL()) && /^https?:/.test(t.de);
};

/// `x`: la biblioteca. `puede(e, url)`: si esa extensión actúa en esa web. `normal()`: la ventana de delante.
function pon(x, { puede, normal, abrible }) {
  const h = x.ctx.router.handlers,
    almacen = x.ctx.store,
    pon = (n, f) => h.set(n, { extensionContext: true, allowRemote: false, callback: f }),
    cambia = (n, f) => {
      const y = h.get(n);
      if (!y) throw Error('La biblioteca de extensiones ha cambiado: falta ' + n);
      const suyo = y.callback;
      y.callback = (ev, ...a) => f(suyo, ev, ...a);
    },
    pestana = id => {
      const wc = almacen.getTabById(id),
        y = wc && S.deWC.get(wc);
      if (!y?.p) throw Error(`No tab with id: ${id}.`);
      return { ...y, wc };
    },
    ventana = id => {
      const v = id > 0 ? [...S.ventanas].find(v => v.w.id === id && !v.privada) : normal();
      if (!v) throw Error(`No window with id: ${id}.`);
      return v;
    },
    /// La ventana desde la que llama: la de su página o, en su proceso de fondo, la de delante.
    deQuien = ev =>
      ev.type === 'frame'
        ? [...S.ventanas].find(v => v.burbuja?.vista.webContents === ev.sender) || S.deWC.get(ev.sender)?.v || normal()
        : normal(),
    cuenta = wc => x.api.tabs.createTabDetails(wc),
    sitio = d => {
      const y = S.deWC.get(almacen.getTabById(d.id));
      return y?.p ? { ...d, index: y.v.pestanas.indexOf(y.p), highlighted: d.active, pinned: y.p.fijada } : d;
    };

  // --- pestañas ---
  pon('tabs.captureVisibleTab', async ({ extension: e }, ...a) => {
    const o = a.find(y => y && typeof y === 'object') || {},
      wc = ventana(a.find(y => typeof y === 'number')).wc,
      u = wc?.getURL() || '';
    if (
      !wc ||
      !(puede(e, u) || suyas(e, u) || ((e.manifest.permissions || []).includes('activeTab') && tocada(e.id, wc)))
    )
      throw Error("Either the '<all_urls>' or 'activeTab' permission is required.");
    const i = await wc.capturePage();
    if (i.isEmpty()) throw Error('Failed to capture tab: view is invisible');
    return o.format === 'png'
      ? i.toDataURL()
      : `data:image/jpeg;base64,${i.toJPEG(Math.min(100, Math.max(1, o.quality ?? 92))).toString('base64')}`;
  });
  pon('tabs.move', (_, ids, o = {}) => {
    const l = [ids].flat().map((id, i) => {
      const { v, p, wc } = pestana(id),
        otra = o.windowId > 0 ? ventana(o.windowId) : v;
      if (otra !== v) v.lleva(p, otra);
      otra.mueve(p, o.index < 0 ? otra.pestanas.length : o.index + i);
      return sitio(cuenta(wc));
    });
    return Array.isArray(ids) ? l : l[0];
  });
  pon('tabs.duplicate', (_, id) => {
    const { v, wc } = pestana(id);
    if (!abrible(wc.getURL())) throw Error('Dirección no permitida');
    return cuenta(v.nueva(wc.getURL()).vista.webContents);
  });
  pon('tabs.highlight', (_, o = {}) => {
    const v = ventana(o.windowId),
      p = v.pestanas[[o.tabs].flat()[0]];
    if (!p) throw Error(`No tab at index: ${[o.tabs].flat()[0]}.`);
    v.elige(p);
    return { id: v.w.id, focused: v.w.isFocused() };
  });
  pon('tabs.detectLanguage', async ({ extension: e }, id) => {
    const wc = typeof id === 'number' ? pestana(id).wc : ventana().wc;
    if (!wc || !(puede(e, wc.getURL()) || tocada(e.id, wc))) throw Error('Cannot access contents of the page.');
    const l = String(await wc.executeJavaScript('document.documentElement.lang').catch(() => ''));
    return /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(l) ? l : 'und';
  });
  // Sin decir la pestaña es la de delante; Electron la exige.
  const suya = id => (typeof id === 'number' ? pestana(id).wc : ventana().wc);
  pon('tabs.getZoom', (_, id) => suya(id)?.getZoomFactor() ?? 1);
  pon('tabs.setZoom', (_, a, b) => {
    const z = b ?? a;
    if (typeof z !== 'number' || z < 0 || z > 5) throw Error('Invalid zoom factor');
    suya(b === undefined ? undefined : a)?.setZoomFactor(z || 1);
  });
  // La biblioteca no distingue la ventana, y daba la pestaña de delante a quien preguntaba por la suya.
  cambia('tabs.query', (suyo, ev, { currentWindow, lastFocusedWindow, highlighted, index, ...o } = {}) => {
    const v = deQuien(ev)?.w.id,
      aqui = currentWindow ?? lastFocusedWindow;
    if (o.windowId === -2) o.windowId = v;
    return suyo(ev, o)
      .map(sitio)
      .filter(
        d =>
          (aqui == null || (d.windowId === v) === aqui) &&
          (highlighted == null || d.highlighted === highlighted) &&
          (index == null || d.index === index),
      );
  });
  cambia('tabs.get', (suyo, ev, id) => {
    pestana(id);
    return sitio(suyo(ev, id));
  });
  cambia('tabs.getCurrent', (_, ev) => {
    const y = ev.type === 'frame' && S.deWC.get(ev.sender);
    return y?.p ? sitio(cuenta(ev.sender)) : undefined;
  });
  cambia('tabs.update', async (suyo, ev, a, b) => {
    const id = typeof a === 'number' ? a : null;
    if (id !== null) pestana(id);
    try {
      return await suyo(ev, a, b);
    } catch (e) {
      // La página no ha cargado o ha ido a otra: el cambio está hecho igual.
      if (!/ERR_/.test(e.message)) throw e;
      const wc = id === null ? ventana().wc : almacen.getTabById(id);
      return wc ? sitio(cuenta(wc)) : undefined;
    }
  });

  // --- permisos: un sitio está concedido si lo cubre otro más amplio ---
  cambia('permissions.contains', (_, { extension: e }, o = {}) => {
    const t = x.api.permissions.permissionMap.get(e.id) || {},
      muestra = p =>
        p.replace(/^\*:/, 'https:').replace('://*.', '://a.').replace('://*/', '://a.a/').replace(/\*/g, '');
    return (
      (o.permissions || []).every(p => (t.permissions || []).includes(p)) &&
      (o.origins || []).every(p =>
        (t.origins || []).some(q => q === p || Q.todas(q) || (!Q.todas(p) && Q.casa(q, muestra(p)))),
      )
    );
  });

  // --- menús ---
  pon('contextMenus.update', ({ extension: e }, id, o = {}) => {
    const l = x.api.contextMenus.menus.get(e.id),
      y = l?.get(id);
    if (!y) throw Error(`Cannot find menu item with id ${id}`);
    const { id: _, onclick: __, ...resto } = o;
    l.set(id, { ...y, ...resto });
  });
  const envia = x.ctx.router.sendEvent.bind(x.ctx.router);
  x.ctx.router.sendEvent = (id, n, ...a) => {
    if (n === 'contextMenus.onClicked' && a[1]) {
      toca(id, almacen.getTabById(a[1].id));
      if (!a[0].frameUrl) a[0] = { ...a[0], frameId: 0 };
    }
    return envia(id, n, ...a);
  };

  // --- sus páginas abiertas ---
  pon('runtime.getContexts', ({ extension: e }, f = {}) => {
    const base = { incognito: false, tabId: -1, windowId: -1, frameId: -1 },
      ses = x.ctx.session,
      l = Object.values(ses.serviceWorkers.getAllRunning()).some(w => suyas(e, w.scope))
        ? [{ ...base, contextId: e.id, contextType: 'BACKGROUND' }]
        : [];
    for (const wc of webContents.getAllWebContents()) {
      if (wc.isDestroyed() || wc.session !== ses || !suyas(e, wc.getURL())) continue;
      const y = S.deWC.get(wc),
        v = y?.v || [...S.ventanas].find(v => v.burbuja?.vista.webContents === wc);
      l.push({
        ...base,
        contextId: `${e.id}-${wc.id}`,
        contextType: y?.p ? 'TAB' : v?.panelExtension?.wc === wc ? 'SIDE_PANEL' : v ? 'POPUP' : 'OFFSCREEN_DOCUMENT',
        documentUrl: wc.getURL(),
        documentOrigin: origen(wc.getURL()),
        frameId: 0,
        tabId: y?.p ? wc.id : -1,
        windowId: v ? v.w.id : -1,
      });
    }
    const vale = (k, v) => !Array.isArray(f[k]) || f[k].includes(v);
    return l.filter(
      c =>
        vale('contextTypes', c.contextType) &&
        vale('contextIds', c.contextId) &&
        vale('documentUrls', c.documentUrl) &&
        vale('documentOrigins', c.documentOrigin) &&
        vale('tabIds', c.tabId) &&
        vale('windowIds', c.windowId) &&
        vale('frameIds', c.frameId) &&
        (typeof f.incognito !== 'boolean' || !f.incognito),
    );
  });

  // --- descargas: cada una ve y maneja solo las suyas ---
  const ficha = b => ({
      id: b.id,
      url: b.url,
      finalUrl: b.url,
      filename: b.item.getSavePath(),
      mime: b.item.getMimeType(),
      startTime: b.inicio,
      state: { completed: 'complete', progressing: 'in_progress' }[b.estado] || 'interrupted',
      paused: b.estado === 'progressing' && b.item.isPaused(),
      bytesReceived: b.item.getReceivedBytes(),
      totalBytes: b.item.getTotalBytes() || -1,
      fileSize: b.item.getTotalBytes() || -1,
      exists: b.estado === 'completed',
      incognito: false,
      danger: 'safe',
      byExtensionId: b.de,
    }),
    mia = (e, id) => {
      permiso(e, 'downloads');
      const b = BAJADAS.get(id);
      if (b?.de !== e.id) throw Error('Invalid download id');
      return b;
    };
  pon('downloads.download', ({ extension: e }, o = {}) => {
    permiso(e, 'downloads');
    const url = String(o.url || '');
    if (!/^(https?:|data:)/i.test(url) && !url.startsWith(`blob:chrome-extension://${e.id}/`))
      throw Error('Invalid URL');
    if ((o.method && o.method !== 'GET') || o.headers?.length)
      throw Error('Solo se puede descargar con GET y sin cabeceras');
    const ses = x.ctx.session;
    return new Promise((si, mal) => {
      const t = setTimeout(() => {
          ses.off('will-download', llega);
          mal(Error('NETWORK_FAILED'));
        }, 30e3),
        llega = (_, item) => {
          if (item.getURLChain()[0] !== url && item.getURL() !== url) return;
          clearTimeout(t);
          ses.off('will-download', llega);
          const b = { id: bajada++, de: e.id, url, item, estado: 'progressing', inicio: new Date().toISOString() };
          BAJADAS.set(b.id, b);
          item.once('done', (_, s) => {
            const antes = ficha(b).state;
            b.estado = s;
            envia(e.id, 'downloads.onChanged', { id: b.id, state: { previous: antes, current: ficha(b).state } });
          });
          envia(e.id, 'downloads.onCreated', ficha(b));
          si(b.id);
        };
      // Antes que el gestor de descargas: así llega con el nombre que ella quiere.
      ses.prependListener('will-download', llega);
      require('../downloads/downloads').pide({
        url,
        nombre: String(o.filename || '')
          .split(/[\\/]/)
          .pop(),
        preguntar: !!o.saveAs,
      });
      ses.downloadURL(url);
    });
  });
  pon('downloads.search', ({ extension: e }, o = {}) => {
    permiso(e, 'downloads');
    return [...BAJADAS.values()]
      .filter(b => b.de === e.id)
      .map(ficha)
      .filter(d => ['id', 'url', 'filename', 'state', 'mime'].every(k => o[k] === undefined || o[k] === d[k]))
      .slice(0, o.limit || undefined);
  });
  for (const k of ['cancel', 'pause', 'resume'])
    pon('downloads.' + k, ({ extension: e }, id) => {
      const b = mia(e, id);
      if (b.estado === 'progressing') b.item[k]();
    });
  pon('downloads.erase', ({ extension: e }, o = {}) => {
    permiso(e, 'downloads');
    const l = [...BAJADAS.values()].filter(b => b.de === e.id && (o.id === undefined || o.id === b.id)).map(b => b.id);
    for (const id of l) BAJADAS.delete(id);
    return l;
  });
  pon('downloads.show', ({ extension: e }, id) => shell.showItemInFolder(mia(e, id).item.getSavePath()));
  pon('downloads.showDefaultFolder', ({ extension: e }) => {
    permiso(e, 'downloads');
    shell.openPath(app.getPath('downloads'));
  });

  // --- entrar con una cuenta: se abre su página en una pestaña y se espera a que vuelva a la extensión ---
  pon('identity.launchWebAuthFlow', ({ extension: e }, o = {}) => {
    permiso(e, 'identity');
    if (!/^https?:/i.test(o.url)) throw Error('Authorization page could not be loaded.');
    if (!o.interactive) throw Error('User interaction required.');
    const v = normal();
    if (!v) throw Error('User interaction required.');
    const p = v.nueva(o.url),
      wc = p.vista.webContents,
      vuelta = `https://${e.id}.chromiumapp.org`;
    return new Promise((si, mal) => {
      const llega = ev => {
        if (origen(ev.url) !== vuelta) return;
        ev.preventDefault();
        si(ev.url);
        setImmediate(() => v.pestanas.includes(p) && v.cierra(p));
      };
      wc.on('will-redirect', llega);
      wc.on('will-navigate', llega);
      wc.once('destroyed', () => mal(Error('The user did not approve access.')));
    });
  });

  // --- panel lateral ---
  pon('sidePanel.setOptions', ({ extension: e }, o = {}) => {
    permiso(e, 'sidePanel');
    const y = panel(e),
      d = typeof o.tabId === 'number' ? (y.tabs[o.tabId] ||= {}) : y;
    if (typeof o.path === 'string') d.path = o.path;
    if (typeof o.enabled === 'boolean') d.enabled = o.enabled;
    for (const v of S.ventanas) if (v.panelExtension?.id === e.id && !direccionPanel(e, v.wc?.id)) v.cierraLateral();
  });
  pon('sidePanel.getOptions', ({ extension: e }, o = {}) => {
    const y = panel(e);
    return { path: y.path, enabled: y.enabled, ...y.tabs[o.tabId] };
  });
  pon('sidePanel.setPanelBehavior', ({ extension: e }, o = {}) => {
    permiso(e, 'sidePanel');
    panel(e).alPulsar = !!o.openPanelOnActionClick;
  });
  pon('sidePanel.getPanelBehavior', ({ extension: e }) => ({ openPanelOnActionClick: panel(e).alPulsar }));
  pon('sidePanel.open', ({ extension: e }, o = {}) => {
    permiso(e, 'sidePanel');
    const v = typeof o.tabId === 'number' ? pestana(o.tabId).v : ventana(o.windowId),
      u = direccionPanel(e, o.tabId ?? v.wc?.id);
    if (!u) throw Error(`No active side panel for tabId: ${o.tabId}`);
    v.abreLateral(e.id, u);
  });
  pon('sidePanel.close', ({ extension: e }) => {
    for (const v of S.ventanas) if (v.panelExtension?.id === e.id) v.cierraLateral();
  });
  // Lo último: también vigila lo que se acaba de añadir aquí.
  L.pon(x, { puede, abrible, tocada });
  const ex = x.ctx.session.extensions;
  ex.on('extension-unloaded', (_, e) => {
    for (const v of S.ventanas) if (v.panelExtension?.id === e.id) v.cierraLateral();
    OPCIONES_PANEL.delete(e.id);
    TOCADAS.delete(e.id);
    for (const b of BAJADAS.values()) if (b.de === e.id) BAJADAS.delete(b.id);
  });
}

const panel = e => {
  if (!OPCIONES_PANEL.has(e.id))
    OPCIONES_PANEL.set(e.id, { path: e.manifest.side_panel?.default_path, enabled: true, alPulsar: false, tabs: {} });
  return OPCIONES_PANEL.get(e.id);
};
/// La página de su panel en esa pestaña, o nada. Solo puede ser suya.
function direccionPanel(e, tab) {
  const { tabs, ...y } = panel(e),
    o = { ...y, ...tabs[tab] };
  if (!o.path || o.enabled === false) return '';
  try {
    const u = new URL(o.path, `chrome-extension://${e.id}/`).href;
    return suyas(e, u) ? u : '';
  } catch {
    return '';
  }
}
/// Si pulsar su icono abre el panel en vez de su ventanita.
const panelAlPulsar = (e, tab) =>
  (e?.manifest.permissions || []).includes('sidePanel') && panel(e).alPulsar ? direccionPanel(e, tab) : '';

module.exports = { direccionPanel, panelAlPulsar, pon, toca, tocada };
