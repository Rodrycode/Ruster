'use strict';
// Lo que piden las webs a través del preload: qué esconder, cerrar su ventana, preguntar algo o rellenar una contraseña.
const { ipcMain } = require('electron');
const D = require('../storage/data'),
  E = require('../shield/shield'),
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
