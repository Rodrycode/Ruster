'use strict';
// Las páginas de Ruster: ruster://inicio/, ruster://ajustes/… Se mandan enteras en un solo archivo, con su estilo y sus guiones dentro.
const fs = require('fs'),
  path = require('path'),
  { randomBytes } = require('crypto');
const D = require('../storage/data'),
  I = require('../i18n');
const HOJAS = ['internal.css'],
  AJUSTES = [
    'common',
    'language',
    'general',
    'appearance',
    'search-downloads',
    'shield',
    'privacy',
    'private-access',
    'security',
    'connection',
    'addresses',
    'profiles',
    'sync',
    'languages',
    'import',
    'about',
    'menu',
  ];
/// La de inicio avanzada tiene su propio armazón, sin el lateral ni lo de common.js.
const INICIO = {
  base: 'home.html',
  guiones: ['base', 'columns', 'drag', 'start'].map(n => `home/${n}.js`),
  hojas: ['home/home.css'],
};
/// El modo lectura enseña lo de una web: sin nada de lo común, y con su propia política.
const LECTURA = { base: 'reader.html', guiones: ['reader.js'], hojas: ['reader.css'] };
/// En el orden en que se cargan: cada guion ve lo que han dejado los de antes. El de Ajustes es también el del menú.
const PAGINAS = {
  historial: { guiones: ['history.js'] },
  favoritos: { guiones: ['bookmarks.js'] },
  descargas: { guiones: ['../ui/download-rows.js', 'downloads.js'], hojas: ['../ui/download-rows.css', ...HOJAS] },
  claves: { guiones: ['passwords.js'] },
  extensiones: { guiones: ['extensions.js'] },
  tareas: { guiones: ['tasks.js'] },
  ajustes: { guiones: AJUSTES.map(n => `settings/${n}.js`) },
};
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8'),
  junta = (l, e) => l.map(f => `<${e}>\n${lee(f)}</${e}>`).join('\n');

/// Los textos en el idioma elegido, antes de los guiones de la página. Con `<` escapado no pueden cerrar el guion ni abrir otro.
const conTextos = html =>
  html.replace(
    '<script>',
    () =>
      `<script>var textosDeRuster = ${JSON.stringify(I.paquete()).replace(/</g, '\\u003c')};</script>\n<script>\n${lee('../i18n/t.js')}</script>\n<script>`,
  );
function monta(h) {
  const t = armazon(h);
  return t && conTextos(t);
}
function armazon(h) {
  if (h === 'error') return lee('error.html');
  // Hay dos de inicio, y se elige en Ajustes. La tradicional va entera en su archivo.
  if (h === 'inicio' && D.datos().tipoInicio === 'tradicional') return lee('home-classic.html');
  const suya = h === 'inicio' ? INICIO : h === 'lectura' ? LECTURA : Object.hasOwn(PAGINAS, h) && PAGINAS[h];
  if (!suya) return null;
  const { base = 'internal.html', guiones, hojas = HOJAS } = suya;
  return lee(base)
    .replace('<!--__CSS__-->', () => junta(hojas, 'style'))
    .replace('<!--__JS__-->', () => junta(base === 'internal.html' ? ['common.js', ...guiones] : guiones, 'script'));
}
const POLITICA =
  "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'";
/// Para el modo lectura. Aunque algo de la web se colara, no se ejecutaría: solo corre el guion que lleva la clave de esta vez, y no hay
/// adónde mandar nada. Las imágenes son lo único que puede venir de fuera.
const politicaLectura = clave =>
  `default-src 'none'; style-src 'nonce-${clave}'; script-src 'nonce-${clave}'; img-src https: http: data:; form-action 'none'; ` +
  "frame-ancestors 'none'; base-uri 'none'; require-trusted-types-for 'script'; trusted-types 'none'";
/// Contesta a ruster://. Nada puede cargar cosas de fuera, y ninguna web puede meterlas en un marco.
function interna(r) {
  const u = new URL(r.url);
  let t = u.pathname === '/' && monta(u.hostname),
    politica = POLITICA;
  if (!t) return new Response(I.t('error.noExiste'), { status: 404 });
  if (u.hostname === 'lectura') {
    const clave = randomBytes(18).toString('base64');
    t = t.replace(/<(script|style)>/g, `<$1 nonce="${clave}">`);
    politica = politicaLectura(clave);
  }
  return new Response(t, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy': politica,
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
    },
  });
}
module.exports = { interna, monta, PAGINAS };
