'use strict';
// Quién llama y qué puede saber. La biblioteca se cree el identificador que le mandan y reparte los avisos a todas: una extensión sin
// ningún permiso recibía las cookies de cualquier web, y podía hacerse pasar por otra que sí los tuviera.
const { ipcMain } = require('electron');

const CASA = /^chrome-extension:\/\/([a-p]{32})(\/|$)/,
  de = u => CASA.exec(u || '')?.[1];
/// La extensión de la que sale el mensaje, dicha por Chromium y no por ella.
const quien = ev => de(ev.serviceWorker ? ev.serviceWorker.scope : ev.senderFrame?.origin);
/// Un marco puede haberse ido ya cuando llega su mensaje: entonces no es de nadie.
const esElla = (ev, id) => {
  try {
    return quien(ev) === id;
  } catch {
    return false;
  }
};
/// Los mensajes entran por aquí, tanto de sus páginas como de su proceso de fondo.
function puerta(router) {
  const d = router.delegate;
  if (d.vigilada) return;
  d.vigilada = true;
  for (const k of ['onRouterMessage', 'onAddListener', 'onRemoveListener'])
    if (typeof d[k] !== 'function') throw Error('La biblioteca de extensiones ha cambiado: falta ' + k);
  const { onRouterMessage: pide, onAddListener: pon, onRemoveListener: quita } = d;
  ipcMain.removeHandler('crx-msg');
  ipcMain.removeListener('crx-add-listener', pon);
  ipcMain.removeListener('crx-remove-listener', quita);
  // Sin identificador se queda en lo que la biblioteca deja a cualquiera, que lo mira ella.
  d.onRouterMessage = async (ev, id, ...a) => {
    if (id !== undefined && !esElla(ev, id)) throw Error('No permitido');
    return pide(ev, id, ...a);
  };
  d.onAddListener = (ev, id, n) => esElla(ev, id) && pon(ev, id, n);
  d.onRemoveListener = (ev, id, n) => esElla(ev, id) && quita(ev, id, n);
  ipcMain.handle('crx-msg', d.onRouterMessage);
  ipcMain.on('crx-add-listener', d.onAddListener);
  ipcMain.on('crx-remove-listener', d.onRemoveListener);
}

/// `x`: la biblioteca. `puede(e, url)`: si actúa en esa web. `tocada(id, wc)`: si se acaba de usar en esa pestaña.
function pon(x, { puede, abrible, tocada }) {
  const r = x.ctx.router,
    h = r.handlers,
    tiene = (e, p) =>
      (e.manifest.permissions || []).includes(p) ||
      (x.api.permissions.permissionMap.get(e.id)?.permissions || []).includes(p);
  /// La dirección y el título de una pestaña, solo si tiene «tabs» o actúa en esa web. Como en Chrome.
  const ve = (e, d) => {
      const wc = x.ctx.store.getTabById(d.id);
      return tiene(e, 'tabs') || puede(e, d.url || '') || de(d.url) === e.id || (!!wc && tocada(e.id, wc));
    },
    tapa = (e, d) => {
      if (!d || typeof d !== 'object' || ve(e, d)) return d;
      const { url, pendingUrl, title, favIconUrl, ...resto } = d;
      return resto;
    },
    tapaTodo = (e, y) => {
      if (Array.isArray(y)) return y.map(z => tapaTodo(e, z));
      if (!y || typeof y !== 'object') return y;
      return Array.isArray(y.tabs) ? { ...y, tabs: y.tabs.map(d => tapa(e, d)) } : 'index' in y ? tapa(e, y) : y;
    };
  for (const [n, y] of h) {
    if (!/^(tabs|windows)\./.test(n)) continue;
    const suyo = y.callback;
    y.callback = async (ev, ...a) => {
      const s = await suyo(ev, ...a),
        e = ev.extension;
      if (!e) return s;
      // Preguntar «¿hay alguna en esta dirección?» también es saberla.
      const o = n === 'tabs.query' && a[0];
      return tapaTodo(e, o && (o.url || o.title) ? s.filter(d => ve(e, d)) : s);
    };
  }
  /// Lo que le llega a esa extensión de un aviso para todas, o nada si no le toca.
  const recorta = (e, n, a) => {
    if (n.startsWith('cookies.')) {
      const c = a[0]?.cookie;
      return tiene(e, 'cookies') &&
        c &&
        puede(e, `http${c.secure ? 's' : ''}://${String(c.domain).replace(/^\./, '')}/`)
        ? a
        : null;
    }
    if (n.startsWith('webNavigation.')) return tiene(e, 'webNavigation') && abrible(a[0]?.url) ? a : null;
    if (n === 'tabs.onUpdated') {
      if (!a[2] || ve(e, a[2])) return a;
      const { url, title, favIconUrl, ...cambio } = a[1] || {};
      return Object.keys(cambio).length ? [a[0], cambio, tapa(e, a[2])] : null;
    }
    return a.map(y => tapaTodo(e, y));
  };
  const envia = r.sendEvent.bind(r);
  r.sendEvent = (id, n, ...a) => {
    const ids = id ? [id] : new Set((r.listeners.get(n) || []).map(l => l.extensionId));
    for (const i of ids) {
      const e = (r.session.extensions || r.session).getExtension(i),
        suyo = id ? a : e && recorta(e, n, a);
      if (suyo) envia(i, n, ...suyo);
    }
  };
  puerta(r);
}
module.exports = { pon };
