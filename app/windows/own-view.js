'use strict';
// Una vista de Ruster encima de la página o a su lado, con lo suyo de app/ui/. No puede ir a ninguna parte.
const { WebContentsView } = require('electron');
const path = require('path'),
  S = require('./shared');
/// `fondo`: transparente si no se dice.
function vistaPropia(v, archivo, fondo = '#00000000') {
  const vista = new WebContentsView({ webPreferences: S.PREF_UI }),
    wc = vista.webContents;
  vista.setBackgroundColor(fondo);
  S.deWC.set(wc, { v });
  v.teclas(wc);
  wc.on('will-navigate', e => e.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  vista.lista = wc.loadFile(path.join(__dirname, '../ui', archivo)).catch(() => {});
  v.w.contentView.addChildView(vista);
  v.w.contentView.addChildView(v.panel); // El panel, siempre encima.
  return vista;
}
function quitaVista(v, vista) {
  if (!vista) return;
  if (!v.w.isDestroyed()) v.w.contentView.removeChildView(vista);
  if (vista.webContents.isDestroyed()) return;
  S.deWC.delete(vista.webContents);
  vista.webContents.close();
}
module.exports = { vistaPropia, quitaVista };
