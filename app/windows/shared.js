'use strict';
// Lo que comparten las partes de una ventana. La clase entera, y lo que hace falta de fuera, se ponen aquí al arrancar:
// así cada parte puede abrir otra ventana sin que unos archivos se pidan a otros en círculo.
const path = require('path');
let relojInicios;
const S = {
  MAC: process.platform === 'darwin',
  LINUX: process.platform === 'linux',
  INICIO: 'ruster://inicio/',
  CALLA: 700, // Lo que hay que estar sin teclear, en milisegundos, para que las teclas vuelvan a la página tras escribir un PIN.
  /// Todas las abiertas, en el orden en que se abrieron.
  ventanas: new Set(),
  /// De los contenidos de una vista, a su ventana y su pestaña.
  deWC: new Map(),
  PREF: {
    preload: path.join(__dirname, '../preload.js'),
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    nodeIntegrationInSubFrames: true,
    plugins: true,
    spellcheck: true,
    safeDialogs: true,
    focusOnNavigation: false,
  },
  PREF_UI: { preload: path.join(__dirname, '../ui/preload-ui.js'), sandbox: true, contextIsolation: true },
  esInterna: u => u.startsWith('ruster://'),
  /// Las que solo llevan lo de Ruster. La de lectura enseña lo de una web, y cuenta como una web para todo lo que se pueda pedir.
  deFiar: u => u.startsWith('ruster://') && !u.startsWith('ruster://lectura/'),
  /// El origen de un marco, si de verdad es el de su dirección: uno aislado (sandbox) tiene la dirección de la web, pero no es ella. Con un
  /// certificado que el usuario ha dado por bueno no se sabe quién contesta, así que tampoco cuenta.
  origenDe(f) {
    try {
      const u = new URL(f.url);
      if (!/^https?:$/.test(u.protocol) || f.origin !== u.origin) return '';
      return S.Ventana?.confiadas.has(u.hostname.replace(/^www\./, '')) ? '' : u.origin;
    } catch {
      return '';
    }
  },
  todas: () => {
    for (const v of S.ventanas) v.pinta();
  },
  /// Las páginas de inicio a la vista vuelven a pedir sus columnas. Varios cambios seguidos, un solo aviso.
  inicios: () => {
    relojInicios ||= setTimeout(() => {
      relojInicios = null;
      for (const v of S.ventanas) S.avisaInicio(v);
    }, 200);
  },
  avisaInicio: v => {
    if (v.privada) return;
    for (const p of v.aLaVista()) {
      const wc = p.vista?.webContents;
      if (p.url === S.INICIO && wc && !wc.isDestroyed()) wc.send('pagina', { columnas: true });
    }
  },
  /// Lo pone window.js.
  Ventana: null,
  privada: null,
  conTor: null,
  abreComo: null,
  /// Una página de una extensión, como sus opciones.
  esExtension: u => u.startsWith('chrome-extension://'),
  /// Lo pone main.js con `conecta`.
  preparaSesion: () => {},
  abrirDescargas: () => [],
  alCerrarUltima: () => {},
};
module.exports = S;
