'use strict';
// Lo que se contesta en lugar de lo cortado, para que la web no note el corte. Nunca se mira de qué web se trata.
const fs = require('fs'),
  path = require('path'),
  D = require('../storage/data');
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
/// Los que la web usa por su nombre nada más cargar: con un guion vacío, el reproductor de vídeo falla y arranca tarde.
/// Las listas solo les ponen su pieza en unas pocas webs. La pieza contesta «no hay anuncios».
const PIEZAS = [
  [/^https?:\/\/imasdk\.googleapis\.com\/js\/sdkloader\/ima3(_debug)?\.js(\?|$)/i, 'google-ima.js'],
  [/^https?:\/\/c\.amazon-adsystem\.com\/aax2\/apstag\.js(\?|$)/i, 'amazon_apstag.js'],
];
/// Las que ninguna lista trae. La web mira si existe su nombre y, si no, tapa la página pidiendo que se quite el bloqueador.
/// Las tres contestan lo mismo: aquí estoy y no hay anuncios.
const PROPIAS = [
  [
    /^https?:\/\/[^/]+\.servedby-buysellads\.com\/monetization(\.\w+)?\.js(\?|$)/i,
    'window._bsa ||= { init() {}, reload() {} };',
  ],
  [
    /^https?:\/\/cdn\.carbonads\.com\/carbon\.js(\?|$)/i,
    'window._carbonads ||= { init() {}, refresh() {}, reload() {} };',
  ],
  [
    /^https?:\/\/media\.ethicalads\.io\/.*\/ethicalads(\.min)?\.js(\?|$)/i,
    'window.ethicalads ||= { wait: Promise.resolve([]), load() {}, load_placements() {}, reload() {} };',
  ],
];
let recursos;
const piezaDe = url => {
  const [, propia] = PROPIAS.find(([r]) => r.test(url)) || [];
  if (propia) return VACIO + Buffer.from(propia).toString('base64');
  const [, n] = PIEZAS.find(([r]) => r.test(url)) || [];
  if (!n) return '';
  recursos ||= new Map(
    JSON.parse(fs.readFileSync(path.join(__dirname, 'resources.json')))
      .filter(x => PIEZAS.some(p => p[1] === x.name))
      .map(x => [x.name, x.content]),
  );
  return recursos.has(n) ? VACIO + recursos.get(n) : '';
};
/// No trae anuncios: es la parte del reproductor que les hace sitio, y sin ella falla.
const DEL_REPRODUCTOR = /^[^?#]*\/(videojs-contrib-ads|videojs\.ads)([-_.][^/?]*)?\.(js|css)(\?|$)/i,
  delReproductor = (url, tipo) => (tipo === 'script' || tipo === 'stylesheet') && DEL_REPRODUCTOR.test(url);
/// Vacío si se corta sin más. Los datos se siguen cortando: una respuesta vacía rompe a quien espera un JSON.
function enSuLugar(url, tipo) {
  if (tipo === 'image') return PUNTO;
  if (tipo === 'xhr') return PRUEBA.test(url) ? VACIO : '';
  if (tipo !== 'script') return '';
  return piezaDe(url) || (CEBO.test(url) || REDES.test(D.huesped(url)) ? VACIO : '');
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
module.exports = { enSuLugar, delReproductor, quizaInocente, inocente, noCarga };
