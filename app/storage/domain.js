'use strict';
// El dominio principal de una dirección: cuenta.ejemplo.com y www.ejemplo.com son ejemplo.com. Las cookies van por él.
// Sin la lista completa de terminaciones, que es enorme: los países con dos partes y los alojamientos más comunes.
const DOBLES =
    /^(com?|net|org|gob|gov|gouv|edu|ac|nom|ne|or|go|mil|web|info|ltd|plc|sch|me|id|firm|gen|ind|art|adv|blog)$/,
  CASAS = new Set(
    'github.io gitlab.io pages.dev workers.dev netlify.app vercel.app web.app firebaseapp.com herokuapp.com blogspot.com wordpress.com appspot.com azurewebsites.net cloudfront.net onrender.com fly.dev surge.sh glitch.me myshopify.com r2.dev ngrok.io ngrok-free.app duckdns.org'.split(
      ' ',
    ),
  );
function dominio(h) {
  h = String(h || '')
    .toLowerCase()
    .replace(/^\.+|\.+$/g, '');
  const p = h.split('.');
  if (p.length < 3 || h.includes(':') || /^[\d.]+$/.test(h)) return h;
  const dos = p.slice(-2).join('.'),
    larga = CASAS.has(dos) || (p.at(-1).length === 2 && DOBLES.test(p.at(-2)));
  return p.slice(larga ? -3 : -2).join('.');
}
module.exports = { CASAS, dominio };
