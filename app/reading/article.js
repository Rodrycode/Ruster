'use strict';
// La limpieza de un artículo. Viene de una web y no es de fiar, tampoco después de pasar por Readability: aquí solo pasa lo que está en
// las listas. No es HTML sino un árbol, «[etiqueta, atributos, hijos]», y la página de lectura lo monta pieza a pieza: no hay nada que
// interpretar, y lo que no se conoce no llega.
const { deCasa } = require('../shield/phishing'),
  D = require('../storage/data'),
  { t } = require('../i18n');

/// Sin traducir: son etiquetas de HTML.
const ETIQUETAS = new Set(
  (
    'p h1 h2 h3 h4 h5 h6 a img figure figcaption ul ol li dl dt dd blockquote pre code kbd samp var em i b strong u s del ins ' +
    'sub sup small mark abbr q cite br hr table caption thead tbody tfoot tr th td div section article span'
  ).split(' '),
);
/// Con lo que llevan dentro. Las demás que no estén arriba se quitan, pero se queda su texto.
const FUERA = new Set(
  (
    'script style noscript template object embed applet form input button select textarea option datalist svg canvas audio ' +
    'link meta base title head frame frameset dialog portal'
  ).split(' '),
);
const VACIAS = new Set(['img', 'br', 'hr']),
  VIDEO = new Set(['iframe', 'video']);
const FONDO = 80, // Lo que se puede anidar.
  PIEZAS = 60000,
  LETRAS = 3e6;
const FOTO = /^data:image\/(png|jpeg|gif|webp|avif);base64,[A-Za-z0-9+/=\s]+$/;

/// Una dirección de la web, entera y sin usuario ni contraseña. Nada si es de otra clase: «javascript:», «ruster:», «file:»…
function direccion(x, base, clases = /^https?:$/) {
  if (typeof x !== 'string' || !x || x.length > 8000) return '';
  try {
    const u = new URL(x, base);
    if (!clases.test(u.protocol)) return '';
    u.username = u.password = '';
    return u.href;
  } catch {
    return '';
  }
}
const casa = u => {
  const h = new URL(u).hostname;
  return deCasa(h) || /^0\./.test(h);
};
/// Una imagen. Un artículo de Internet no puede pedir nada al router ni a otro aparato de casa.
function foto(x, base) {
  if (typeof x === 'string' && x.startsWith('data:')) return x.length < 12e6 && FOTO.test(x) ? x : '';
  const u = direccion(x, base);
  return u && (!casa(u) || casa(base)) ? u : '';
}
const texto = (x, n) =>
    (typeof x === 'string' ? x : '')
      .replace(/[\s\x00-\x1f\u202a-\u202e\u2066-\u2069]+/g, ' ')
      .trim()
      .slice(0, n),
  entero = (x, a, b) => (/^-?\d{1,6}$/.test(x) && +x >= a && +x <= b ? +x : null),
  idioma = x => (typeof x === 'string' && /^[a-z]{2,3}(-[a-z0-9]{2,8}){0,3}$/i.test(x) ? x : ''),
  sentido = x => (x === 'rtl' || x === 'ltr' ? x : '');

function atributos(e, a, base) {
  const r = {},
    pon = (k, v) => {
      if (v) r[k] = v;
    };
  pon('lang', idioma(a.lang));
  pon('dir', sentido(a.dir));
  if (e === 'a') pon('href', direccion(a.href, base, /^(https?|mailto):$/));
  if (e === 'img') {
    pon('src', foto(a.src, base));
    pon('alt', texto(a.alt, 500));
    pon('width', entero(a.width, 1, 20000));
    pon('height', entero(a.height, 1, 20000));
  }
  if (e === 'td' || e === 'th') {
    pon('colspan', entero(a.colspan, 2, 100));
    pon('rowspan', entero(a.rowspan, 2, 500));
  }
  if (e === 'ol') pon('start', entero(a.start, 0, 99999));
  return Object.keys(r).length ? r : null;
}
/// Los hijos de un nodo ya limpios. `c` lleva la cuenta de todo el artículo.
function limpiaHijos(l, c, fondo) {
  const r = [];
  if (!Array.isArray(l)) return r;
  for (const x of l) {
    if (c.piezas >= PIEZAS || c.letras >= LETRAS || (fondo > FONDO && typeof x !== 'string')) {
      c.cortado = true;
      break;
    }
    c.piezas++;
    if (typeof x === 'string') {
      const t = x.slice(0, LETRAS - c.letras).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\u202a-\u202e\u2066-\u2069]/g, '');
      c.letras += t.length;
      if (t) r.push(t);
      continue;
    }
    if (!Array.isArray(x) || typeof x[0] !== 'string') continue;
    const e = x[0].toLowerCase(),
      suyos = x[1] && typeof x[1] === 'object' ? x[1] : {},
      // Solo lo suyo: nada heredado.
      a = Object.fromEntries(Object.entries(suyos).filter(([, v]) => typeof v === 'string'));
    if (VIDEO.has(e)) {
      const href = direccion(a.src, c.base);
      if (href) r.push(['p', null, [['a', { href }, [t('lectura.videoEn', { web: D.huesped(href) })]]]]);
      continue;
    }
    if (FUERA.has(e)) continue;
    if (!ETIQUETAS.has(e)) {
      r.push(...limpiaHijos(x[2], c, fondo + 1));
      continue;
    }
    const b = atributos(e, a, c.base);
    // Las de un punto son para contar visitas.
    if (e === 'img' && (!b?.src || b.width <= 2 || b.height <= 2)) continue;
    const h = VACIAS.has(e) ? [] : limpiaHijos(x[2], c, fondo + 1);
    if (e === 'a' && !b?.href) r.push(...h);
    else r.push([e, b, h]);
  }
  return r;
}
const letras = l => l.reduce((t, x) => t + (typeof x === 'string' ? x : ' ' + letras(x[2]) + ' '), '');
/// En chino, japonés y coreano no hay espacios: se cuentan los signos.
function minutos(t) {
  const signos = (t.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) || []).length,
    palabras = (t.replace(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g, ' ').match(/[\p{L}\p{N}]+/gu) || []).length;
  return Math.max(1, Math.round(palabras / 230 + signos / 500));
}
/// El artículo listo para enseñar, o nada si no lo hay. `url` la pone Ruster, no la página.
function limpia(x, url) {
  if (!x || typeof x !== 'object' || !D.origen(url)) return null;
  const c = { base: url, piezas: 0, letras: 0, cortado: false },
    cuerpo = limpiaHijos(x.cuerpo, c, 0),
    t = letras(cuerpo);
  if (t.trim().length < 80) return null;
  return {
    url,
    titulo: texto(x.titulo, 500) || D.huesped(url),
    autor: texto(x.autor, 200),
    sitio: texto(x.sitio, 100) || D.huesped(url),
    lang: idioma(x.lang),
    dir: sentido(x.dir),
    minutos: minutos(t),
    cortado: c.cortado || x.cortado === true,
    cuerpo,
  };
}
module.exports = { limpia, direccion, foto };
