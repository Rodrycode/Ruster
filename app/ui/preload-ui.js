const { ipcRenderer, contextBridge } = require('electron');
contextBridge.exposeInMainWorld('ruster', {
  di: (o, x) => ipcRenderer.send('interfaz', o, x),
  oye: (c, f) => {
    if (['estado', 'panel', 'enfoca', 'enlace'].includes(c)) ipcRenderer.on(c, (_, d) => f(d));
  },
});
