'use strict';
// Lo que se ofrece al escribir en la barra, ya ordenado. Sale solo de lo guardado y del historial: mientras se escribe no se pregunta nada a nadie.
const C = require('./columns'),
  D = require('./data'),
  M = require('./search-engines');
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
    const x = M.deBusqueda(D.propios(), h[i].url),
      k = x?.texto.toLowerCase();
    if (x && k.startsWith(q) && k !== q && !l.has(k + '\n' + x.propio)) l.set(k + '\n' + x.propio, x);
  }
  return [...l.values()];
}
const llano = t =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
/// Las pestañas que tienen todas las palabras en su título o en su dirección. Delante, las que empiezan así, y luego lo último visto.
function abiertasCon(t, l, n = 4) {
  const q = llano(t).split(/\s+/).filter(Boolean),
    peso = x => (llano(x.titulo).startsWith(q[0]) || pelada(x.url).toLowerCase().startsWith(q[0]) ? 1 : 0),
    vistas = new Set();
  if (!q.length) return [];
  return l
    .filter(x => {
      const c = llano(x.titulo + ' ' + x.url);
      return q.every(p => c.includes(p));
    })
    .sort((a, b) => peso(b) - peso(a) || (b.visto || 0) - (a.visto || 0))
    .filter(x => !vistas.has(x.url) && vistas.add(x.url))
    .slice(0, n);
}
/// Las filas, en orden. `va` es adónde lleva cada una, y `quitar`, si se puede borrar del historial desde ahí.
/// `abiertas` son las demás pestañas de esa clase de ventana. En las privadas solo salen ellas: nada de lo guardado.
/// Con `completar`, la primera puede ser una página que empiece por lo escrito, y `completa` dice cómo queda en la barra.
function sugiere(t, completar, { abiertas = [], privada = false, tor = false } = {}) {
  if (!t.trim()) return { filas: [], completa: '' };
  const propio = D.conAtajo(t),
    webs = privada ? [] : D.sugerencias(t),
    directa = D.esDireccion(t);
  let primera, c;
  if (completar) {
    const l = webs.map(x => [x, completa(t, x.url)]).filter(x => x[1]),
      // Escrita ya una web entera, no se alarga con una de sus páginas.
      entera = directa && /^[^/?#]+$/.test(t.replace(/^https?:\/\//i, ''));
    [primera, c] = l.find(x => x[1] === t) || (!entera && l[0]) || [];
  }
  const web = x => ({ tipo: 'web', url: x.url, titulo: x.titulo, va: x.url, quitar: !x.guardada }),
    pestanas = abiertasCon(t, abiertas),
    // Si la primera ya está abierta sale una vez, y desde ella se puede saltar: Intro sigue haciendo lo de siempre.
    suya = primera && pestanas.find(x => x.url === primera.url);
  if (privada && !propio && !pestanas.length) return { filas: [], completa: '' };
  return {
    completa: c || '',
    filas: [
      ...(primera ? [{ ...web(primera), ...(suya ? { pestana: suya.id } : {}) }] : []),
      ...(propio ? [{ tipo: 'busca', texto: propio.texto, va: t, en: propio.b.nombre }] : []),
      // Con un atajo, también se puede buscar tal cual: «y si llueve» no es para YouTube.
      ...(c === t
        ? []
        : [{ tipo: directa ? 'ir' : 'busca', texto: t.trim(), va: propio ? D.busca(t.trim(), tor) : t }]),
      ...pestanas
        .filter(x => x !== suya)
        .map(x => ({ tipo: 'pestana', id: x.id, url: x.url, titulo: x.titulo, icono: x.icono })),
      ...(privada ? [] : busquedas(t)).map(x => ({
        tipo: 'antes',
        texto: x.texto,
        va: D.busca(x.texto, false, x.propio),
        quitar: true,
        ...(x.propio ? { en: x.propio } : {}),
      })),
      ...webs.filter(x => x !== primera && !pestanas.some(y => y.url === x.url)).map(web),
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
module.exports = { sugiere, abiertasCon, completa, busquedas, olvida };
