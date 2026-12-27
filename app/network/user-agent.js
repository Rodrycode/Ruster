'use strict';
// Con qué nombre se presenta Ruster. Hay que cargarlo después de app.setName y antes de crear ninguna sesión.
const { app } = require('electron');
const { sincera } = require('./learned-sites');
// Ante las webs, Chrome a secas y en todas partes. Puesto solo en cada sesión, los «service workers» seguían diciendo Ruster y Electron, y WhatsApp lo echaba.
// COMPLETO, con Electron, es solo para las de honest-sites.js y las aprendidas en learned-sites.js.
const COMPLETO = app.userAgentFallback.replace(/ Ruster\/[^ ]+/i, ''),
  CHROME = COMPLETO.replace(/ Electron\/[^ ]+/, '');
app.userAgentFallback = CHROME;
/// Pone en la cabecera de una petición el nombre completo, si es a una de esas.
const nombra = (url, h, ventana) => {
  if (sincera(url, ventana)) for (const k in h) if (/^user-agent$/i.test(k)) h[k] = COMPLETO;
};
module.exports = { COMPLETO, CHROME, nombra };
