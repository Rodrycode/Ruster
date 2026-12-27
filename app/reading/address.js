'use strict';
// La dirección del modo lectura: ruster://lectura/ lleva dentro la de la web de la que sale el artículo.
const { origen } = require('../storage/data');
const LECTURA = 'ruster://lectura/';
const deLectura = url => `${LECTURA}?u=${encodeURIComponent(url)}`;
/// La web de un artículo, o nada si no es una página de lectura o lo que lleva dentro no es de una web.
function original(u) {
  if (!String(u).startsWith(LECTURA)) return '';
  try {
    const x = new URL(u).searchParams.get('u') || '';
    return origen(x) ? x : '';
  } catch {
    return '';
  }
}
module.exports = { LECTURA, deLectura, original };
