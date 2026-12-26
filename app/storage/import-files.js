'use strict';
// Lee los archivos de marcadores y contraseñas que exportan otros navegadores.
const D = require('./data');
function leeFavoritos(t) {
  if (t.trimStart().startsWith('{'))
    return (JSON.parse(t).favoritos || []).map(x => ({ url: x.url, titulo: x.titulo }));
  const des = s =>
    s.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]);
  return [...t.matchAll(/<A [^>]*HREF="([^"]+)"[^>]*>(.*?)<\/A>/gi)].map(m => ({
    url: des(m[1]),
    titulo: des(m[2].replace(/<[^>]+>/g, '')),
    icono: (/\sICON="(data:image\/[^"]{20,60000})"/i.exec(m[0]) || [])[1],
  }));
}
/// CSV de contraseñas de Chrome, Firefox o Ruster.
function leeCSV(t) {
  const filas = [];
  let f = [],
    c = '',
    q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) {
      if (x === '"') {
        if (t[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += x;
    } else if (x === '"') q = true;
    else if (x === ',') {
      f.push(c);
      c = '';
    } else if (x === '\n') {
      f.push(c.replace(/\r$/, ''));
      filas.push(f);
      f = [];
      c = '';
    } else c += x;
  }
  if (c || f.length) {
    f.push(c);
    filas.push(f);
  }
  const n = (filas.shift() || []).map(x => x.toLowerCase().trim()),
    i = k => n.findIndex(x => k.includes(x)),
    [a, b, d] = [i(['url', 'web', 'origin']), i(['username', 'usuario']), i(['password', 'contraseña', 'clave'])];
  return a < 0 || d < 0
    ? []
    : filas.map(x => ({ o: D.origen(x[a] || ''), u: x[b] || '', p: x[d] || '' })).filter(x => x.o && x.p);
}
module.exports = { leeFavoritos, leeCSV };
