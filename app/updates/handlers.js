'use strict';
// Lo que pide Ajustes > Acerca de sobre las versiones nuevas. Lo junta pages/handlers.js con lo demás.
const { dialog } = require('electron'),
  D = require('../storage/data'),
  G = require('../downloads/downloads'),
  N = require('./updates'),
  S = require('../windows/shared'),
  { t } = require('../i18n'),
  { abiertos } = require('../profiles/channel');
/// «Reiniciar y actualizar». Se pregunta solo si se va a perder algo: lo que se está bajando y las ventanas privadas, que no vuelven.
async function reinicia(v) {
  const otros = await abiertos(),
    varios = k => otros.some(x => x.como[k] > 0);
  const l = [
    otros.length &&
      t('version.otrosPerfiles', {
        n: otros.length,
        perfiles: otros.map(x => t('columnas.comillas', { nombre: x.nombre })).join(', '),
      }),
    (G.bajadas.some(b => b.estado === 'progressing') || varios('bajando')) && t('reiniciar.descargas'),
    ([...S.ventanas].some(x => x.privada) || varios('privadas')) && t('reiniciar.privadas'),
  ].filter(Boolean);
  if (l.length) {
    const { response } = await dialog.showMessageBox(v.w, {
      type: 'question',
      message: t('reiniciar.pregunta'),
      detail: l.join('\n'),
      buttons: [t('acerca.reiniciar'), t('comun.ahoraNo')],
      defaultId: 1,
      cancelId: 1,
    });
    if (response) return;
  }
  return N.instala(() => S.Ventana.salir());
}
const ordenes = {
  'version-busca': async () => {
    await N.busca();
    // Ya la está viendo: no hace falta avisar otra vez.
    const n = N.nueva();
    if (n) {
      N.guardado().avisada = n.version;
      D.guardar();
    }
  },
  'version-instala': () => N.baja(),
  'version-cancela': () => N.cancela(),
  'version-reinicia': (_, { v }) => reinicia(v),
  /// Su página en GitHub, con todos los instaladores.
  'version-pagina': (_, { v }) => {
    const n = N.nueva();
    v.nueva(n ? `${N.CONF.web}/tag/${n.tag}` : N.CONF.web);
  },
};
module.exports = { ordenes, reinicia };
