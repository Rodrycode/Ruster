'use strict';
// Las cookies de terceros: las que deja una web metida dentro de otra. Las bloquea el propio motor, y eso solo se puede pedir al arrancar.
// Quitar las cabeceras no basta: la web de dentro las sigue poniendo y leyendo desde su código. Medido.
const { app } = require('electron');
const T = {
  /// El motor de Windows 7 no trae ese interruptor.
  posible: parseInt(process.versions.chrome) >= 118,
  /// Si están bloqueadas ahora. Lo elegido en Ajustes vale para la próxima vez.
  activo: false,
  /// Antes de que Chromium esté listo.
  bloquea() {
    if (!T.posible) return;
    app.commandLine.appendSwitch('test-third-party-cookie-phaseout');
    T.activo = true;
  },
};
module.exports = T;
