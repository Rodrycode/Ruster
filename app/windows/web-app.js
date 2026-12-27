'use strict';
// Una web en su propia ventana, como WhatsApp.
const { app } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  D = require('../storage/data'),
  P = require('../profiles/profiles');
const LINUX = process.platform === 'linux';
// Una web como aplicación aparte: `ruster --app=whatsapp`. Tiene su icono, su ventana y sus propias cookies.
// Las de casa van en aplicaciones.json, en la carpeta de datos del usuario.
const pedida = process.argv.find(a => a.startsWith('--app='))?.slice(6),
  leeApps = f => {
    try {
      return JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch {
      return [];
    }
  };
const web = pedida
  ? [
      ...leeApps(path.join(__dirname, '../storage/web-apps.json')),
      ...leeApps(path.join(P.raiz(), 'aplicaciones.json')),
    ].find(a => a.clave === pedida)
  : null;
if (pedida && !web) {
  console.error('No conozco la aplicación', pedida);
  app.exit(1);
}
if (web) {
  web.suya = u => {
    const h = D.huesped(u);
    return web.web.some(w => h === w || h.endsWith('.' + w));
  };
  app.setPath('userData', path.join(app.getPath('userData'), 'aplicaciones', web.clave));
  const id = 'com.yuanxrodry.ruster.' + (web.id || web.nombre.split(' ')[0]) + (P.actual() && '.' + P.actual());
  if (LINUX) app.setDesktopName?.(id + '.desktop');
  if (process.platform === 'win32') app.setAppUserModelId(id);
}
/// Nada, si Ruster se ha abierto como navegador.
module.exports = web;
