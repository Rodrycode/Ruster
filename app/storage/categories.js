'use strict';
// Las categorías de «Ajustes por web». Las de Ruster se guardan con una clave, y su nombre se pone al enseñarlas; las del usuario, tal cual.
/// Cómo se guardaban hasta la 0.8.3: con su nombre.
const ANTES = { Pornografía: '@adultos', Apuestas: '@apuestas', Otras: '@otras' },
  /// Las que no salen hasta que se piden.
  DE_MAYORES = ['@adultos', '@apuestas'],
  /// Las demás de Ruster, con webs dentro (sites.json) menos la última. Se abren como cualquiera hasta que se diga otra cosa.
  DE_TODOS = [
    '@tele',
    '@musica',
    '@juegos',
    '@social',
    '@ia',
    '@trabajo',
    '@compras',
    '@noticias',
    '@viajes',
    '@bancos',
    '@tramites',
    '@otras',
  ],
  DE_RUSTER = [...DE_MAYORES, ...DE_TODOS];
/// Lo que se guarda para lo que se ha escrito o elegido. Un «@» escrito a mano no puede pasar por una de Ruster que no existe.
function categoria(x) {
  const t = String(x || '')
    .trim()
    .slice(0, 40);
  if (DE_RUSTER.includes(t)) return t;
  if (Object.hasOwn(ANTES, t)) return ANTES[t];
  return t.replace(/^@+\s*/, '') || '@otras';
}
/// Pasa a claves las de una lista ya guardada. Dice si ha cambiado algo.
function convierte(l) {
  let n = 0;
  for (const x of Array.isArray(l) ? l : [])
    if (x && Object.hasOwn(ANTES, x.cat)) {
      x.cat = ANTES[x.cat];
      n++;
    }
  return n > 0;
}
module.exports = { DE_MAYORES, DE_TODOS, categoria, convierte };
