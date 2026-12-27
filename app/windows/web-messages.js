'use strict';
// Lo que piden las webs a través del preload: qué esconder, cerrar su ventana, preguntar algo o rellenar una contraseña.
const { ipcMain } = require('electron');
const D = require('../storage/data'),
  E = require('../shield/shield'),
  H = require('../shield/phishing'),
  X = require('../shield/broken-site'),
  { sincera } = require('../network/learned-sites'),
  { deWC } = require('./window'),
  { sinDecidir } = require('./permissions');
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
// Con «guion», los retoques para ese marco; con «sincera», si a esa web se le dice que es Electron. Va por aquí porque a un canal sin nadie detrás la página lo esperaría para siempre.
ipcMain.on('con-escudo', (e, x) => {
  let r = false;
  try {
    if (x === 'sincera') {
      const v = deWC.get(e.sender)?.v;
      r = sincera(e.senderFrame?.url || '', { privada: !!v?.privada, tor: v?.tor });
    } else if (x?.permiso) {
      const y = deWC.get(e.sender),
        o = D.origen(e.senderFrame?.url || '');
      // Un marco de otra web puede no tener derecho a pedirlo: ahí se deja lo que diga el navegador.
      r = !!y?.p && !y.v.tor && o === D.origen(arriba(e)) && sinDecidir(o, x.permiso);
    } else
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
/// Lo que manda inject/scam.js. A la página no le llega nada de esto.
ipcMain.on('fraude', (e, x) => {
  let r = false;
  try {
    const y = deWC.get(e.sender),
      f = e.senderFrame;
    if (y?.p && f && f === e.sender.mainFrame) {
      if (x?.o === 'vigila') r = H.encendido() && !H.dejada(f.url);
      if (x?.o === 'clave') {
        const s = H.ajena(f.url, String(x.p));
        r = !!s;
        if (s?.sospecha) H.avisa(y.p, f.url, s);
        else if (s && !y.p.pedidos.some(z => z.tipo === 'clave-ajena')) {
          y.v.pide(y.p, 'clave-ajena', { origen: D.huesped(f.url), de: s.nombre }).then(si => {
            if (si !== true || e.sender.isDestroyed()) return;
            H.deja(f.url);
            e.sender.send('fraude-sigue');
          });
          // La primera: no puede quedarse debajo de otra pregunta.
          y.p.pedidos.unshift(y.p.pedidos.pop());
          y.v.muestra();
        }
      }
    }
  } catch (z) {
    console.error('Antifraude:', z.message);
  }
  e.returnValue = r;
});
ipcMain.on('fraude-pide', (e, x) => {
  const y = deWC.get(e.sender),
    f = e.senderFrame;
  if (!y?.p || !f || f !== e.sender.mainFrame || !H.encendido()) return;
  const s =
    x?.que === 'orden'
      ? { por: 'orden' }
      : ['clave', 'tarjeta', 'semilla'].includes(x?.que) && H.pide(f.url, x.que, String(x.dice));
  if (s) H.avisa(y.p, f.url, s);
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
