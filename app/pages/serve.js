'use strict';
// Las páginas de Ruster: ruster://inicio/, ruster://ajustes/… Se mandan enteras en un solo archivo, con su estilo y sus guiones dentro.
const fs = require('fs'),
  path = require('path');
const HOJAS = ['internal.css'],
  AJUSTES = [
    'common',
    'general',
    'appearance',
    'search-downloads',
    'shield',
    'privacy',
    'private-access',
    'connection',
    'import',
    'about',
    'menu',
  ];
/// En el orden en que se cargan: cada guion ve lo que han dejado los de antes. El de Ajustes es también el del menú.
const PAGINAS = {
  historial: { guiones: ['history.js'] },
  favoritos: { guiones: ['bookmarks.js'] },
  descargas: { guiones: ['../ui/download-rows.js', 'downloads.js'], hojas: ['../ui/download-rows.css', ...HOJAS] },
  claves: { guiones: ['passwords.js'] },
  ajustes: { guiones: AJUSTES.map(n => `settings/${n}.js`) },
};
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8'),
  junta = (l, e) => l.map(f => `<${e}>\n${lee(f)}</${e}>`).join('\n');

function monta(h) {
  if (h === 'inicio') return lee('home.html');
  if (h === 'error') return lee('error.html');
  if (!Object.hasOwn(PAGINAS, h)) return null;
  const { guiones, hojas = HOJAS } = PAGINAS[h];
  return lee('internal.html')
    .replace('<!--__CSS__-->', () => junta(hojas, 'style'))
    .replace('<!--__JS__-->', () => junta(['common.js', ...guiones], 'script'));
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
