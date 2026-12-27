'use strict';
// Las páginas de Ruster: ruster://inicio/, ruster://ajustes/… Se mandan enteras en un solo archivo, con su estilo y sus guiones dentro.
const fs = require('fs'),
  path = require('path');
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
  if (h !== 'inicio' && !Object.hasOwn(PAGINAS, h)) return null;
  const { base = 'internal.html', guiones, hojas = HOJAS } = h === 'inicio' ? INICIO : PAGINAS[h];
  return lee(base)
    .replace('<!--__CSS__-->', () => junta(hojas, 'style'))
    .replace('<!--__JS__-->', () => junta(base === INICIO.base ? guiones : ['common.js', ...guiones], 'script'));
}
/// Contesta a ruster://. Nada puede cargar cosas de fuera, y ninguna web puede meterlas en un marco.
function interna(r) {
  const u = new URL(r.url),
    t = u.pathname === '/' && monta(u.hostname);
  if (!t) return new Response('No existe', { status: 404 });
  return new Response(t, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'content-security-policy':
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}
module.exports = { interna, monta, PAGINAS };
