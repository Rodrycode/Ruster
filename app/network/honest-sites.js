'use strict';
// Webs a las que Ruster dice que es Electron. A las demás se presenta como Chrome a secas (user-agent.js).
// Estas rechazan justo a quien dice ser Chrome sin serlo: la comprobación de Cloudflare lo toma por un robot, y el acceso de Google, por un navegador que no es seguro.
// Es la única lista: la usan la cabecera (session.js) y navigator.userAgent (inject/preload.js), que tienen que decir lo mismo.
const SINCERAS = new Set(['challenges.cloudflare.com', 'accounts.google.com']);
/// Cuenta el nombre exacto del servidor: ni sus subdominios ni otro que lo lleve dentro.
const sincera = u => {
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) && SINCERAS.has(x.hostname);
  } catch {
    return false;
  }
};
module.exports = { SINCERAS, sincera };
