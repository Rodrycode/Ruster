'use strict';
// Con qué nombre se presenta Ruster. Hay que cargarlo después de app.setName y antes de crear ninguna sesión.
const { app } = require('electron');
const { sincera } = require('./learned-sites');
// Ante las webs, Chrome a secas y en todas partes. Puesto solo en cada sesión, los «service workers» seguían diciendo Ruster y Electron, y WhatsApp lo echaba.
// COMPLETO, con Electron, es solo para las de honest-sites.js y las aprendidas en learned-sites.js.
const COMPLETO = app.userAgentFallback.replace(/ Ruster\/[^ ]+/i, ''),
  // Con la versión recortada, como la dan todos los Chromium: con la entera, algunas webs lo toman por un robot.
  CHROME = COMPLETO.replace(/ Electron\/[^ ]+/, '').replace(/(Chrome\/\d+)[\d.]*/, '$1.0.0.0');
app.userAgentFallback = CHROME;
/// Pone en la cabecera de una petición el nombre completo, si es a una de esas.
const nombra = (url, h, ventana) => {
  if (sincera(url, ventana)) for (const k in h) if (/^user-agent$/i.test(k)) h[k] = COMPLETO;
};
// Las cabeceras Sec-CH-UA las manda cualquier Chromium y Electron no: sin ellas, Cloudflare no deja entrar.
// Dicen lo mismo que navigator.userAgentData en la página: «Chromium», y la marca de relleno que toca según la versión.
const marcas = v => {
  const c = [' ', '(', ':', '-', '.', '/', ')', ';', '=', '?', '_'],
    relleno = `"Not${c[v % 11]}A${c[(v + 1) % 11]}Brand";v="${['8', '99', '24'][v % 3]}"`,
    l = [relleno, `"Chromium";v="${v}"`];
  return (v % 2 ? l.reverse() : l).join(', ');
};
const PISTAS = {
  'sec-ch-ua': marcas(parseInt(process.versions.chrome) || 0),
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': `"${{ win32: 'Windows', darwin: 'macOS' }[process.platform] || 'Linux'}"`,
};
/// Solo por conexión segura o al propio equipo, como hace Chromium.
const conPistas = (url, h) => {
  if (!/^(https|wss):|^(http|ws):\/\/(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/i.test(url)) return;
  const ya = new Set(Object.keys(h).map(k => k.toLowerCase()));
  for (const k in PISTAS) if (!ya.has(k)) h[k] = PISTAS[k];
};
module.exports = { COMPLETO, CHROME, nombra, conPistas, marcas };
