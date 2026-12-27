'use strict';
// Lo que pide Ajustes > Acerca de sobre las versiones nuevas. Lo junta pages/handlers.js con lo demás.
const { dialog } = require('electron'),
  D = require('../storage/data'),
  G = require('../downloads/downloads'),
  N = require('./updates'),
  S = require('../windows/shared'),
  { abiertos } = require('../profiles/channel');
/// «Reiniciar y actualizar». Se pregunta solo si se va a perder algo: lo que se está bajando y las ventanas privadas, que no vuelven.
async function reinicia(v) {
  const otros = await abiertos(),
    varios = k => otros.some(x => x.como[k] > 0);
  const l = [
    otros.length &&
      `También se ${otros.length > 1 ? 'cerrarán los perfiles' : 'cerrará el perfil'} ${otros.map(x => `«${x.nombre}»`).join(', ')}, y al acabar ${otros.length > 1 ? 'vuelven' : 'vuelve'} con sus pestañas.`,
    (G.bajadas.some(b => b.estado === 'progressing') || varios('bajando')) && 'Se cortarán las descargas en marcha.',
    ([...S.ventanas].some(x => x.privada) || varios('privadas')) &&
      'Las ventanas de incógnito y de Tor se cerrarán y no se recuperan.',
  ].filter(Boolean);
  if (l.length) {
    const { response } = await dialog.showMessageBox(v.w, {
      type: 'question',
      message: '¿Reiniciar Ruster ahora?',
      detail: l.join('\n'),
      buttons: ['Reiniciar y actualizar', 'Ahora no'],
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
