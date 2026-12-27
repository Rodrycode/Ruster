'use strict';
// Entrar con una passkey. El motor espera la llave sin enseñar nada: aquí se dice qué hacer y se deja cancelar.
const { ipcMain } = require('electron');
const D = require('../storage/data'),
  { dibujo } = require('./qr'),
  { deWC } = require('./window');
// El código para el móvil lo da el motor, si sabe (electron/electron#55427). Mientras no lo dé, nada de esto se enciende y el aviso dice
// que no se puede. Se guarda con la página que lo pidió: es de un solo uso y no vale para otra.
const codigos = new WeakMap(),
  marco = f => f && `${f.processId}:${f.routingId}`;
let puede = false;
const deMarco = f => {
  const wc = f && require('electron').webContents.fromFrame(f);
  return wc && deWC.get(wc) ? wc : null;
};
/// Llega al empezar cada petición que puede atender un móvil, antes o después de abrirse el aviso.
function movil(d) {
  try {
    const wc = deMarco(d.frame),
      qr = /^FIDO:\/\d{20,700}$/.test(d.qrCode) && dibujo(d.qrCode);
    if (!wc || !qr) return;
    puede = true;
    const quien = marco(d.frame),
      y = deWC.get(wc);
    codigos.set(wc, { quien, qr });
    for (const x of y.p?.pedidos || [])
      if (x.tipo === 'passkey' && x.datos.quien === quien) {
        x.datos.qr = qr;
        y.v.muestra();
      }
  } catch (e) {
    console.error('Passkey:', e.message);
  }
}
/// Ha acabado, bien o mal: ese código ya no sirve.
function movilFin(d) {
  try {
    const wc = deMarco(d.frame);
    if (!wc || codigos.get(wc)?.quien !== marco(d.frame)) return;
    codigos.delete(wc);
    const y = deWC.get(wc);
    if (y.p) for (const x of [...y.p.pedidos]) if (x.tipo === 'passkey' && x.datos.qr) x.fin('hecho');
  } catch (e) {
    console.error('Passkey:', e.message);
  }
}
ipcMain.handle('passkey-movil', () => puede);
const cierra = (p, id) => {
  for (const x of [...p.pedidos]) if (x.tipo === 'passkey' && (id === undefined || x.datos.id === id)) x.fin('hecho');
};
/// Contesta `true` si hay que dejarlo: se ha cancelado o se ha cambiado de página.
ipcMain.handle('passkey', async (e, id, crea) => {
  const y = deWC.get(e.sender),
    origen = D.huesped(e.senderFrame?.url || '');
  if (!y?.p || !origen) return false;
  const quien = marco(e.senderFrame),
    c = codigos.get(e.sender),
    qr = c?.quien === quien ? c.qr : null;
  return (await y.v.pide(y.p, 'passkey', { id: String(id), crea: !!crea, origen, quien, qr })) !== 'hecho';
});
ipcMain.on('passkey-fin', (e, id) => {
  const y = deWC.get(e.sender);
  if (y?.p) cierra(y.p, String(id));
});
/// Una llave con varias cuentas de la misma web. Si no se contesta, la página se queda esperando para siempre.
async function cuentas(d, sigue) {
  let id = null;
  try {
    const wc = d.frame && require('electron').webContents.fromFrame(d.frame),
      y = wc && deWC.get(wc);
    if (y?.p) {
      cierra(y.p);
      const i = await y.v.pide(y.p, 'cuenta-passkey', {
        origen: d.relyingPartyId,
        lista: d.accounts.map(c => ({ nombre: c.displayName || c.name || 'Sin nombre', de: c.name || '' })),
      });
      id = d.accounts[i]?.credentialId ?? null;
    }
  } catch (e) {
    console.error('Passkey:', e.message);
  } finally {
    id ? sigue(id) : sigue();
  }
}
module.exports = { cuentas, movil, movilFin };
