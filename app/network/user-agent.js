'use strict';
// Con qué nombre se presenta Ruster. Hay que cargarlo después de app.setName y antes de crear ninguna sesión.
const { app } = require('electron');
// Ante las webs, Chrome a secas y en todas partes. Puesto solo en cada sesión, los «service workers» seguían diciendo Ruster y Electron, y WhatsApp lo echaba.
const COMPLETO = app.userAgentFallback.replace(/ Ruster\/[^ ]+/i, ''),
  CHROME = COMPLETO.replace(/ Electron\/[^ ]+/, '');
app.userAgentFallback = CHROME;
module.exports = { COMPLETO, CHROME };
