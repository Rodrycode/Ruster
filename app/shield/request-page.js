'use strict';
// De qué página es cada cosa que se pide.
const { origen } = require('../storage/data');

/// Al ir a otra web, sus primeras peticiones pueden llegar antes que el aviso de que se ha cambiado de página. Entonces la dirección
/// de la pestaña aún es la de antes, y sin mirar esto se les aplicaría el escudo de la otra web.
/// `actual`: la dirección de la pestaña; `yendo`: adónde va, si va a algún sitio; `referente`: quién dice la petición que la pide.
function paginaDe(actual, yendo, referente) {
  const o = origen(referente);
  if (yendo && o && o === origen(yendo) && o !== origen(actual)) return yendo;
  return origen(actual) ? actual : referente || '';
}
module.exports = { paginaDe };
