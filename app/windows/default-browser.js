'use strict';
// ¿Es Ruster el navegador por defecto? Lo pregunta el pollo.
const { app, shell } = require('electron'),
  path = require('path');
const D = require('../storage/data'),
  P = require('../profiles/profiles'),
  { ventanas } = require('./window');
/// El navegador del equipo es Ruster, no uno de sus perfiles: en Linux el sistema lo reconoce por el nombre de la aplicación.
function comoRuster(f) {
  if (process.platform !== 'linux' || !P.actual()) return f();
  app.setDesktopName(P.nombreDeApp('') + '.desktop');
  try {
    return f();
  } finally {
    app.setDesktopName(P.nombreDeApp() + '.desktop');
  }
}
const esDefecto = () => comoRuster(() => app.isDefaultProtocolClient('https'));
/// En Windows manda lo que el usuario eligió en Configuración, no lo que apunte el programa: se pregunta quién abre de verdad las webs.
const porDefecto = async () =>
  process.platform !== 'win32'
    ? esDefecto()
    : app.getApplicationInfoForProtocol('https://').then(
        i => path.normalize(i.path).toLowerCase() === process.execPath.toLowerCase(),
        () => false,
      );
/// Solo si no lo es ya. «Ahora no» lo deja dos semanas; «No volver a preguntar», para siempre. No interrumpe si hay otra cosa abierta.
async function preguntaDefecto() {
  if (P.actual()) return; // Lo pregunta el principal.
  const ya = await porDefecto(),
    d = D.datos(),
    v = [...ventanas].find(x => !x.privada && !x.emergente);
  if (!v || v.abierto || d.defecto < 0 || Date.now() < d.defecto || ya) return;
  v.abre('defecto', { estado: 'pregunta' });
}
async function ponDefecto(v) {
  if (process.platform === 'win32') {
    if (!(await porDefecto())) shell.openExternal('ms-settings:defaultapps?registeredAppUser=Ruster');
  } else for (const k of ['http', 'https']) comoRuster(() => app.setAsDefaultProtocolClient(k));
  // El pollo solo lo celebra cuando es verdad: en Windows y Mac hay que confirmarlo en el sistema.
  for (let i = 0; i < 40; i++) {
    if (await porDefecto()) {
      if (!v.w.isDestroyed()) v.abre('defecto', { estado: 'feliz' });
      return true;
    }
    if (i === 2 && !v.w.isDestroyed()) v.abre('defecto', { estado: 'falta' });
    await new Promise(r => setTimeout(r, i < 3 ? 300 : 1500));
  }
  return false;
}
module.exports = { esDefecto, preguntaDefecto, ponDefecto };
