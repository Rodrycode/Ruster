const { ipcRenderer, contextBridge } = require('electron');
contextBridge.exposeInMainWorld('ruster', {
  /// Los usa i18n/t.js.
  textos: ipcRenderer.sendSync('textos'),
  di: (o, x) => ipcRenderer.send('interfaz', o, x),
  oye: (c, f) => {
    if (['estado', 'panel', 'enfoca', 'enlace', 'menu-cerrado', 'voz'].includes(c)) ipcRenderer.on(c, (_, d) => f(d));
  },
});
