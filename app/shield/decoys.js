'use strict';
// Lo que se contesta en lugar de lo cortado, para que la web no note el corte. Nunca se mira de qué web se trata.
const D = require('../storage/data');
const VACIO = 'data:application/javascript;base64,',
  PUNTO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
/// Las redes de anuncios que más se usan para mirar si algo las corta.
const REDES =
  /(^|\.)(doubleclick\.net|google(syndication|adservices|tagservices)\.com|amazon-adsystem\.com|adnxs\.com|taboola\.com|outbrain\.com|criteo\.(com|net)|pubmatic\.com|rubiconproject\.com|ads-twitter\.com|media\.net|openx\.net|smartadserver\.com|adform\.net|teads\.tv|casalemedia\.com|moatads\.com|adsafeprotected\.com)$/i;
/// Guiones con nombre de anuncio.
const CEBO =
  /\/[^/?]*(ads?|advert\w*|adsense|adsbygoogle|prebid|pbjs|gpt|banners?|sponsor\w*|ima3|popunder|adframe|adblock\w*|pagead)([-_.][^/?]*)?\.js(\?|$)/i;
/// Un guion, o la portada de un servidor: quien los pide con fetch no los ejecuta, mira si fallan.
const PRUEBA = /^[^?]*(\.js|:\/\/[^/?]+\/?)(\?|$)/;
/// Vacío si se corta sin más. Los datos se siguen cortando: una respuesta vacía rompe a quien espera un JSON.
function enSuLugar(url, tipo) {
  if (tipo === 'image') return PUNTO;
  if (tipo === 'xhr') return PRUEBA.test(url) ? VACIO : '';
  return tipo === 'script' && (CEBO.test(url) || REDES.test(D.huesped(url))) ? VACIO : '';
}

/// Un guion de la propia web con nombre de anuncio y dos líneas dentro («conAnuncios = true») no trae ninguno:
/// está para ver si alguien lo corta. Ese pasa, pero antes se lee aparte.
const base = h => h.split('.').slice(-2).join('.'),
  quizaInocente = (url, pagina, tipo) =>
    tipo === 'script' && CEBO.test(url) && base(D.huesped(url)) === base(D.huesped(pagina));
const CARGA =
  /https?:|\/\/\w+\.\w|document\.write|createElement\(['"](script|iframe|img)|import\(|eval|atob|fetch\(|XMLHttp|new Image|new Function/i;
const noCarga = t => {
  const limpio = t.replace(/\/\*[^]*?\*\/|(^|\s)\/\/.*$/gm, '');
  return !!t.trim() && t.length < 1500 && !CARGA.test(limpio);
};
const vistos = new Map();
async function inocente(url, ses) {
  const k = url.split(/[?#]/)[0];
  if (vistos.has(k)) return vistos.get(k);
  let r = false;
  try {
    const x = await ses.fetch(url, { signal: AbortSignal.timeout(2500), credentials: 'omit' });
    r = x.ok && noCarga(await x.text());
  } catch {} // No llega, o el motor de Windows 7, que no tiene ses.fetch: se corta como siempre.
  vistos.set(k, r);
  if (vistos.size > 500) vistos.delete(vistos.keys().next().value);
  return r;
}
module.exports = { enSuLugar, quizaInocente, inocente, noCarga };
