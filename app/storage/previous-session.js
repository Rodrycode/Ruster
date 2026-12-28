'use strict';
// Las ventanas que había abiertas la última vez, hasta que se recuperan o se borra el historial.
const previa = {
  ventanas: [],
  /// Cuántas pestañas son.
  cuantas: () => previa.ventanas.reduce((n, v) => n + v.pestanas.length, 0),
  coge() {
    const l = previa.ventanas;
    previa.ventanas = [];
    return l;
  },
  /// Las fijadas, que vuelven siempre. Se quitan de las demás, para no recuperarlas dos veces.
  fijadas() {
    const l = previa.ventanas.flatMap(v => v.pestanas.filter(p => p.fijada));
    previa.ventanas = previa.ventanas
      .map(v => ({ ...v, actual: 0, pestanas: v.pestanas.filter(p => !p.fijada) }))
      .filter(v => v.pestanas.length);
    return l;
  },
};
module.exports = previa;
