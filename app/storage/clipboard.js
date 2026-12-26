'use strict';
// El portapapeles del equipo. Desde Electron 44 contesta con promesas; el motor de Windows 7, en el momento. Con `await` valen los dos.
const { clipboard } = require('electron');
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
/// Lo borra solo si sigue siendo `t`: lo que se haya copiado después no se toca.
async function borra(t) {
  try {
    if ((await clipboard.readText()) === t) await clipboard.clear();
  } catch (e) {
    falla(e);
  }
}
module.exports = { lee, escribe, borra };
