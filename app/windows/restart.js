'use strict';
// Cerrar Ruster y volver a abrirlo con las mismas pestañas, para que valga el idioma elegido.
const { app, dialog } = require('electron');
const D = require('../storage/data'),
  G = require('../downloads/downloads'),
  I = require('../i18n'),
  P = require('../updates/install'),
  PP = require('../profiles/profiles'),
  S = require('./shared'),
  { guardaSesion } = require('./saved-session'),
  { sinRepetir } = require('../network/languages'),
  { t } = I;
let alCerrar = null;
/// Se pregunta solo si se va a perder algo: lo que se está bajando y las ventanas privadas, que no vuelven.
async function reinicia(v) {
  const l = [
    G.bajadas.some(b => b.estado === 'progressing') && t('reiniciar.descargas'),
    [...S.ventanas].some(x => x.privada) && t('reiniciar.privadas'),
  ].filter(Boolean);
  if (l.length) {
    const { response } = await dialog.showMessageBox(v.w, {
      type: 'question',
      message: t('reiniciar.pregunta'),
      detail: l.join('\n'),
      buttons: [t('reiniciar.si'), t('comun.ahoraNo')],
      defaultId: 1,
      cancelId: 1,
    });
    if (response) return;
  }
  if (alCerrar) app.off('will-quit', alCerrar);
  guardaSesion();
  D.datos().reinicio = Date.now();
  D.ya();
  alCerrar = () => {
    // El que se abre hereda las variables de este, con el idioma de antes.
    sinRepetir(process.env, process.platform, I.guardado());
    // Sin lo que llevara al abrirse: una dirección o --tor se quedarían con el sitio de las pestañas.
    const args = app.isPackaged ? [] : process.argv.slice(1).filter(x => !x.startsWith('--perfil='));
    // El mismo perfil, y no el principal.
    if (PP.hay()) args.push('--perfil=' + (PP.actual() || PP.PRINCIPAL));
    // En Linux, el que se abre con relaunch() hereda CHROME_DESKTOP y se cae.
    if (process.platform === 'linux') P.reabre(process.execPath, String(process.pid), args);
    else app.relaunch({ args });
  };
  app.once('will-quit', alCerrar);
  S.Ventana.salir();
}
/// Una página ha pedido no cerrarse y el usuario se ha quedado.
function seQueda() {
  if (!alCerrar) return;
  app.off('will-quit', alCerrar);
  alCerrar = null;
  D.datos().reinicio = 0;
  D.guardar();
}
/// ¿Se acaba de reiniciar? Entonces vuelven las pestañas, aunque no esté puesto «Seguir donde lo dejé».
function vuelve() {
  const x = D.datos().reinicio;
  if (!x) return false;
  D.datos().reinicio = 0;
  D.guardar();
  return Date.now() - x < 3600e3;
}
module.exports = { reinicia, seQueda, vuelve };
