'use strict';
// El tema de Ruster: claro, oscuro o el del sistema. Se le dice a Chromium, y a él responden todas las hojas de estilo (`prefers-color-scheme`).
const { nativeTheme } = require('electron');
const D = require('../storage/data');
const TEMAS = { sistema: 'system', claro: 'light', oscuro: 'dark' },
  FONDO = { claro: '#ffffff', oscuro: '#202124', privada: '#2f2741' },
  // La fila donde van los botones: con la ventana delante, detrás, y la de la dirección. Los mismos que en ui/toolbar.css.
  FILA = {
    claro: ['#dfe1e6', '#eceef1', '#ffffff'],
    oscuro: ['#1b1c1f', '#26272b', '#35363a'],
    privada: ['#17131f', '#211b2c', '#2f2741'],
  },
  /// El motor de Windows 7 no sabe hacer transparentes los botones: salen negros y parpadean. Allí llevan el color de su fila.
  OPACOS = parseInt(process.versions.electron) === 22;
const valido = t => typeof t === 'string' && Object.hasOwn(TEMAS, t),
  oscuro = () => nativeTheme.shouldUseDarkColors;
module.exports = {
  valido,
  aplica: () => {
    const { tema } = D.datos();
    nativeTheme.themeSource = valido(tema) ? TEMAS[tema] : 'system';
  },
  /// Lo que se ve de la ventana antes de que se pinte la barra. Las privadas la llevan siempre oscura.
  fondoVentana: privada => (privada ? FONDO.privada : oscuro() ? FONDO.oscuro : FONDO.claro),
  /// Las webs, siempre en blanco: muchas no ponen fondo y cuentan con él.
  fondoPagina: url => (url.startsWith('ruster://') && oscuro() ? FONDO.oscuro : FONDO.claro),
  /// Los botones de la ventana en Windows, del color de los demás iconos de la barra.
  OPACOS,
  FILA,
  botones: (privada, height = 40, fila = 0, opacos = OPACOS) => ({
    color: opacos ? FILA[privada ? 'privada' : oscuro() ? 'oscuro' : 'claro'][fila] : '#00000000',
    symbolColor: privada ? '#b3aac6' : oscuro() ? '#a7adb4' : '#5f6368',
    height,
  }),
  alCambiar: f => nativeTheme.on('updated', f),
};
