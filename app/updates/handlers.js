'use strict';
// Lo que pide Ajustes > Acerca de sobre las versiones nuevas. Lo junta pages/handlers.js con lo demás.
const D = require('../storage/data'),
  N = require('./updates');
module.exports = {
  'version-busca': async () => {
    await N.busca();
    // Ya la está viendo: no hace falta avisar otra vez.
    const n = N.nueva();
    if (n) {
      N.guardado().avisada = n.version;
      D.guardar();
    }
  },
  /// Su página en GitHub, con todos los instaladores.
  'version-pagina': (_, { v }) => {
    const n = N.nueva();
    v.nueva(n ? `${N.CONF.web}/tag/${n.tag}` : N.CONF.web);
  },
};
