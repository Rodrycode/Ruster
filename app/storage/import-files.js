'use strict';
// Lee los archivos de marcadores y contraseñas que exportan otros navegadores, y escribe el de marcadores.
const D = require('./data'),
  { t: di } = require('../i18n');
function leeFavoritos(t) {
  if (t.trimStart().startsWith('{'))
    return (JSON.parse(t).favoritos || []).map(x => ({ url: x.url, titulo: x.titulo }));
  const des = s =>
    s.replace(/&(amp|lt|gt|quot|#39);/g, (_, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[k]);
  // Cada <DL> es lo que lleva dentro la carpeta del <H3> de antes. Las de una carpeta van a la de más afuera.
  // La barra y «otros marcadores» son sitios del navegador, no carpetas de la persona: lo suyo queda suelto.
  const l = [],
    dentro = [];
  let titulo = '';
  for (const m of t.matchAll(/<H3([^>]*)>(.*?)<\/H3>|<(\/?)DL\b[^>]*>|<A [^>]*HREF="([^"]+)"[^>]*>(.*?)<\/A>/gi)) {
    if (m[2] !== undefined)
      titulo = /_FOLDER="true"/i.test(m[1]) ? '' : des(m[2].replace(/<[^>]+>/g, '')).trim() || di('comun.carpeta');
    else if (m[4] === undefined) {
      m[3] ? dentro.pop() : dentro.push(titulo);
      titulo = '';
    } else {
      const carpeta = dentro.find(Boolean);
      l.push({
        url: des(m[4]),
        titulo: des(m[5].replace(/<[^>]+>/g, '')),
        icono: (/\sICON="(data:image\/[^"]{20,60000})"/i.exec(m[0]) || [])[1],
        ...(carpeta ? { carpeta } : {}),
      });
    }
  }
  return l;
}
/// El archivo que entienden los demás navegadores.
function escribeFavoritos(marcadores, carpetas) {
  const h = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
    de = id => marcadores.filter(f => f.carpeta === id).map(f => `<DT><A HREF="${h(f.url)}">${h(f.titulo)}</A>`);
  return [
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${h(di('comun.marcadores'))}</TITLE>`,
    '<DL><p>',
    ...carpetas.flatMap(k => [`<DT><H3>${h(k.nombre)}</H3>`, '<DL><p>', ...de(k.id), '</DL><p>']),
    ...de(undefined),
    '</DL><p>',
    '',
  ].join('\n');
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
    // Como las llaman los navegadores en su archivo: sin traducir.
    [a, b, d] = [i(['url', 'web', 'origin']), i(['username', 'usuario']), i(['password', 'contraseña', 'clave'])];
  return a < 0 || d < 0
    ? []
    : filas.map(x => ({ o: D.origen(x[a] || ''), u: x[b] || '', p: x[d] || '' })).filter(x => x.o && x.p);
}
/// El CSV que entienden los demás navegadores. Va sin cifrar: quien lo pida tiene que saberlo.
function escribeCSV(l) {
  const c = s => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return ['url,username,password', ...l.map(x => [x.o, x.u, x.p].map(c).join(','))].join('\r\n') + '\r\n';
}
module.exports = { leeFavoritos, escribeFavoritos, leeCSV, escribeCSV };
