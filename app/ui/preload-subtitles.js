const { ipcRenderer, contextBridge } = require('electron');
contextBridge.exposeInMainWorld('ruster', {
  di: (o, x) => ipcRenderer.send('subtitulos', o, x),
  oye: f => ipcRenderer.on('subtitulos', (_, d) => f(d)),
});
