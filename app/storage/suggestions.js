'use strict';
// Lo que se ofrece al escribir en la barra, ya ordenado. Sale solo de lo guardado y del historial: mientras se escribe no se pregunta nada a nadie.
const C = require('./columns'),
  D = require('./data');
const pelada = u => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/^([^/?#]+)\/$/, '$1');

/// Lo escrito, seguido de lo que le falta para ser esa dirección. Nada, si no empieza igual.
function completa(t, url) {
  const [antes, esquema = '', www = ''] = /^(https?:\/\/)?(www\.)?/i.exec(t),
    resto = t.slice(antes.length),
    p = pelada(url);
  if (!resto || /\s/.test(t) || !p.toLowerCase().startsWith(resto.toLowerCase())) return '';
  if (esquema && !url.startsWith(esquema.toLowerCase())) return '';
  if (www && !new URL(url).hostname.startsWith('www.')) return '';
  return t + p.slice(resto.length);
}
/// Lo que se ha buscado antes y empieza así, lo último primero.
function busquedas(t, n = 3) {
  const q = t.trim().toLowerCase(),
    l = new Map();
  if (!q) return [];
  const h = D.datos().historial;
  for (let i = h.length - 1; i >= Math.max(0, h.length - 4000) && l.size < n; i--) {
    const x = D.deBusqueda(h[i].url),
      k = x.toLowerCase();
    if (k.startsWith(q) && k !== q && !l.has(k)) l.set(k, x);
  }
  return [...l.values()];
}
/// Las filas, en orden. `va` es adónde lleva cada una, y `quitar`, si se puede borrar del historial desde ahí.
/// Con `completar`, la primera puede ser una página que empiece por lo escrito, y `completa` dice cómo queda en la barra.
function sugiere(t, completar) {
  if (!t.trim()) return { filas: [], completa: '' };
  const webs = D.sugerencias(t),
    u = D.direccion(t),
    directa = /^magnet:/i.test(t.trim()) || u !== D.busca(t.trim());
  let primera, c;
  if (completar) {
    const l = webs.map(x => [x, completa(t, x.url)]).filter(x => x[1]),
      // Escrita ya una web entera, no se alarga con una de sus páginas.
      entera = directa && /^[^/?#]+$/.test(t.replace(/^https?:\/\//i, ''));
    [primera, c] = l.find(x => x[1] === t) || (!entera && l[0]) || [];
  }
  const web = x => ({ tipo: 'web', url: x.url, titulo: x.titulo, va: x.url, quitar: !x.guardada });
  return {
    completa: c || '',
    filas: [
      ...(primera ? [web(primera)] : []),
      ...(c === t ? [] : [{ tipo: directa ? 'ir' : 'busca', texto: t.trim(), va: t }]),
      ...busquedas(t).map(texto => ({ tipo: 'antes', texto, va: D.busca(texto), quitar: true })),
      ...webs.filter(x => x !== primera).map(web),
    ],
  };
}
/// Quita del historial una página, o todas las veces que se haya buscado algo.
function olvida({ tipo, url, texto }) {
  const d = D.datos(),
    k = texto?.toLowerCase();
  d.historial = d.historial.filter(h => (tipo === 'web' ? h.url !== url : D.deBusqueda(h.url).toLowerCase() !== k));
  C.olvidaVisitas();
}
module.exports = { sugiere, completa, busquedas, olvida };
