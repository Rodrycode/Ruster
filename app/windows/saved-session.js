'use strict';
// Apunta las pestañas abiertas, para «Seguir donde lo dejé». Las privadas, nunca.
const D = require('../storage/data'),
  { ventanas } = require('./shared');
function guardaSesion() {
  const l = [...ventanas]
    .filter(v => !v.privada && !v.emergente && !v.cerrando)
    .flatMap(v =>
      v.pestanas.filter(p => D.origen(p.url) && !D.reservada(p.url)).map(p => ({ url: p.url, titulo: p.titulo })),
    );
  if (l.length || [...ventanas].some(v => !v.privada && !v.cerrando)) {
    D.datos().sesion = l;
    D.guardar();
  }
}
module.exports = { guardaSesion };
