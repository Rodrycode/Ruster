'use strict';
// El portapapeles del equipo. Desde Electron 44 contesta con promesas; el motor de Windows 7, en el momento. Con `await` valen los dos.
const { ClipboardItem, clipboard } = require('electron');
const falla = e => console.error('Portapapeles:', e.message);
/// El texto copiado. Vacío si no lo hay o no se puede leer.
async function lee() {
  try {
    return String((await clipboard.readText()) || '');
  } catch (e) {
    falla(e);
    return '';
  }
}
async function escribe(t) {
  try {
    await clipboard.writeText(String(t));
  } catch (e) {
    falla(e);
  }
}
/// Una imagen de Electron. Devuelve si se ha podido.
async function imagen(i) {
  try {
    if (clipboard.writeImage) clipboard.writeImage(i);
    else await clipboard.write([new ClipboardItem({ 'image/png': new Blob([i.toPNG()], { type: 'image/png' }) })]);
    return true;
  } catch (e) {
    falla(e);
    return false;
  }
}
/// Lo borra solo si sigue siendo `t`: lo que se haya copiado después no se toca.
async function borra(t) {
  try {
    if ((await clipboard.readText()) === t) await clipboard.clear();
  } catch (e) {
    falla(e);
  }
}
module.exports = { lee, escribe, imagen, borra };
