'use strict';
// Los buscadores: los de Ruster y los que añade el usuario, que además tienen un atajo: «w gato» busca en Wikipedia.
const BUSCADORES = {
  Google: 'https://www.google.com/search?q=',
  DuckDuckGo: 'https://duckduckgo.com/?q=',
  Brave: 'https://search.brave.com/search?q=',
  Bing: 'https://www.bing.com/search?q=',
  Ecosia: 'https://www.ecosia.org/search?q=',
};
/// Los propios que ya vienen puestos. Se pueden cambiar y quitar.
const DE_SERIE = [
  { nombre: 'Wikipedia', atajo: 'w', url: 'https://es.wikipedia.org/w/index.php?search=%s' },
  { nombre: 'YouTube', atajo: 'y', url: 'https://www.youtube.com/results?search_query=%s' },
];
const llena = (b, t) => b.url.replace('%s', () => encodeURIComponent(t));
/// Lo escrito, si empieza por el atajo de uno de `l`, con su espacio y algo detrás.
function conAtajo(l, t) {
  const m = /^(\S+)\s+(\S[^]*)$/.exec(t.trim()),
    b = m && l.find(x => x.atajo === m[1].toLowerCase());
  return b ? { b, texto: m[2].trim() } : null;
}
/// Cómo reconocer lo buscado en una dirección. Si va en la ruta no se distingue de una página cualquiera de esa web.
const molde = ({ nombre, url }, propio) => {
  const u = new URL(url),
    [k] = [...u.searchParams].find(([, v]) => v === '%s') || [];
  if (!k) return null;
  return {
    propio: propio ? nombre : '',
    h: u.host,
    r: u.pathname,
    k,
    fijos: [...u.searchParams].filter(x => x[0] !== k),
  };
};
let moldes, deCual;
/// Lo buscado y, si es en uno propio, en cuál. Nada, si no es una página de resultados.
function deBusqueda(l, url) {
  if (deCual !== l) {
    deCual = l;
    moldes = [
      ...Object.entries(BUSCADORES).map(([nombre, u]) => molde({ nombre, url: u + '%s' })),
      ...l.map(b => molde(b, true)),
    ].filter(Boolean);
  }
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const m = moldes.find(
      x => x.h === u.host && x.r === u.pathname && x.fijos.every(([k, v]) => u.searchParams.get(k) === v),
    ),
    texto = (m && u.searchParams.get(m.k)?.trim()) || '';
  return texto ? { texto, propio: m.propio } : null;
}
/// Uno nuevo o, con `antes`, el que cambia. Devuelve cómo queda, o en `mal`, qué le pasa.
function revisa(l, { nombre, atajo, url, antes } = {}) {
  const limpio = x =>
      String(x ?? '')
        .replace(/\s+/g, ' ')
        .trim(),
    otros = l.filter(x => x.nombre !== antes),
    igual = (a, b) => a.toLowerCase() === b.toLowerCase();
  nombre = limpio(nombre).slice(0, 40);
  atajo = limpio(atajo).toLowerCase();
  url = String(url ?? '').trim();
  if (!nombre) return { mal: 'Ponle un nombre' };
  if ([...Object.keys(BUSCADORES), ...otros.map(x => x.nombre)].some(x => igual(x, nombre)))
    return { mal: `Ya hay un buscador que se llama ${nombre}` };
  if (!/^[\p{L}\p{N}_@!+*-]{1,20}$/u.test(atajo))
    return { mal: 'El atajo tiene que ser una palabra corta, sin espacios ni puntos' };
  const suyo = otros.find(x => x.atajo === atajo);
  if (suyo) return { mal: `El atajo «${atajo}» ya es de ${suyo.nombre}` };
  if (!/^[a-z][a-z\d+.-]*:/i.test(url) || /^[^/]+:\d/.test(url)) url = 'https://' + url;
  if (url.split('%s').length !== 2)
    return { mal: 'La dirección tiene que llevar %s una vez, donde va lo que se busca' };
  try {
    const [a, b] = ['uno', 'dos'].map(t => new URL(url.replace('%s', t)));
    if (!/^https?:$/.test(a.protocol)) return { mal: 'La dirección tiene que empezar por https:// o http://' };
    // Lo escrito no puede decidir a qué web se va.
    if (a.origin !== b.origin || a.username || b.username || a.password || b.password)
      return { mal: 'Lo que se busca tiene que ir detrás del nombre de la web' };
  } catch {
    return { mal: 'Esa dirección no vale' };
  }
  return { bueno: { nombre, atajo, url: url.slice(0, 2000) } };
}
module.exports = { BUSCADORES, DE_SERIE, llena, conAtajo, deBusqueda, revisa };
