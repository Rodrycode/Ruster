const { ipcRenderer, contextBridge } = require('electron');
contextBridge.exposeInMainWorld('ruster', {
  /// Los usa i18n/t.js.
  textos: ipcRenderer.sendSync('textos'),
  di: (o, x) => ipcRenderer.send('subtitulos', o, x),
  oye: f => ipcRenderer.on('subtitulos', (_, d) => f(d)),
});
