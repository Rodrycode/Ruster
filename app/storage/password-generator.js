'use strict';
// Contraseñas al azar. Sin letras que se confunden al copiarlas a mano, y con símbolos que casi ninguna web rechaza.
const { randomInt } = require('crypto');
const TIPOS = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789'],
  SIMBOLOS = '-_.!@#$%*+?',
  MIN = 8,
  MAX = 64;
const alAzar = l => l[randomInt(l.length)];
/// Lo pedido, dentro de lo posible. `tope`: lo más que admite el campo de la web.
function opciones(x, tope) {
  const n = Math.round(+x?.largo) || 20,
    cabe = tope >= MIN ? Math.min(MAX, tope) : MAX;
  return { largo: Math.min(cabe, Math.max(MIN, n)), simbolos: x?.simbolos !== false };
}
/// Lleva al menos una de cada tipo, que es lo que suelen exigir las webs, en un sitio cualquiera.
function genera(x, tope) {
  const { largo, simbolos } = opciones(x, tope),
    tipos = simbolos ? [...TIPOS, SIMBOLOS] : TIPOS,
    todas = tipos.join(''),
    l = tipos.map(alAzar);
  while (l.length < largo) l.push(alAzar(todas));
  for (let i = l.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l.join('');
}
module.exports = { genera, opciones, MIN, MAX, SIMBOLOS };
