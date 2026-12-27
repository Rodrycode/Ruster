'use strict';
// Entrar con una passkey. El motor espera la llave sin enseñar nada: aquí se dice qué hacer y se deja cancelar.
const { ipcMain } = require('electron');
const D = require('../storage/data'),
  { deWC } = require('./window');
const cierra = (p, id) => {
  for (const x of [...p.pedidos]) if (x.tipo === 'passkey' && (id === undefined || x.datos.id === id)) x.fin('hecho');
};
/// Contesta `true` si hay que dejarlo: se ha cancelado o se ha cambiado de página.
ipcMain.handle('passkey', async (e, id, crea) => {
  const y = deWC.get(e.sender),
    origen = D.huesped(e.senderFrame?.url || '');
  if (!y?.p || !origen) return false;
  return (await y.v.pide(y.p, 'passkey', { id: String(id), crea: !!crea, origen })) !== 'hecho';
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
module.exports = { cuentas };
