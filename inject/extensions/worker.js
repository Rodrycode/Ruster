// En el proceso de fondo de cada extensión, lo que Electron deja a medias. build.mjs lo pone detrás de lo de la biblioteca.
if (process.type === 'service-worker') {
  const { contextBridge, ipcRenderer } = require('electron');
  contextBridge.executeInMainWorld({
    func: motivo => {
      const c = globalThis.chrome;
      if (!c?.runtime?.getManifest) return;
      const lista = () => {
        const l = new Set();
        return {
          l,
          addListener: f => l.add(f),
          removeListener: f => l.delete(f),
          hasListener: f => l.has(f),
          hasListeners: () => !!l.size,
        };
      };
      // Sin atajos en su manifiesto, Chrome tampoco lo pone, pero algunas cuentan con él.
      c.commands ||= { onCommand: lista(), getAll: f => (f ? f([]) : Promise.resolve([])) };
      // Electron no avisa de que se acaba de instalar, y muchas hacen ahí sus menús y sus ajustes.
      const { l, ...aviso } = lista();
      Object.defineProperty(c.runtime, 'onInstalled', { value: aviso, configurable: true, enumerable: true });
      setTimeout(async () => {
        const d = await motivo(c.runtime.id).catch(() => null);
        if (d) for (const f of l) f(d);
      });
    },
    args: [id => ipcRenderer.invoke('crx-msg', id, 'ruster.motivo')],
  });
}
