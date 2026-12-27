// Lo que hacen al arrancar las que no arrancaban: apuntarse a avisos de apartados que Ruster no tiene.
chrome.tabCapture.onStatusChanged.addListener(() => {});
chrome.tabGroups.onRemoved.addListener(() => {});
chrome.bookmarks.onChanged.addListener(() => {});
chrome.omnibox.onInputEntered.addListener(() => {});
chrome.identity.onSignInChanged.addListener(() => {});
browser.windows.onFocusChanged.addListener(() => {});
browser.commands.onCommand.addListener(() => {});
browser.webNavigation.onBeforeNavigate.addListener(() => {});
const teclas = [];
chrome.commands.onCommand.addListener((n, t) => teclas.push([n, t?.url]));
const cambios = [];
let oculto;
chrome.storage.onChanged.addListener((c, zona) => cambios.push([zona, Object.keys(c)[0]]));
/// Con función, como las de siempre: lo que da y el error que deja.
const con = (f, ...a) =>
  new Promise(si => f(...a, r => si({ r, error: chrome.runtime.lastError?.message, luego: null })));
const promesa = (f, ...a) =>
  f(...a).then(
    r => ({ r }),
    e => ({ error: e.message }),
  );
const HACE = {
  oculto: (...a) => {
    oculto = a;
  },
  medios: () => oculto,
  teclas: async () => ({ teclas, todas: await chrome.commands.getAll() }),
  almacen: async () => {
    await chrome.storage.local.set({ a: 1 });
    await chrome.storage.sync.set({ b: 2 });
    await chrome.storage.sync.clear();
    return { local: await chrome.storage.local.get(null), sync: await chrome.storage.sync.get(null), cambios };
  },
  errores: async () => ({
    funcion: await con(chrome.tabs.get, 99999),
    limpio: chrome.runtime.lastError === undefined,
    promesa: await promesa(chrome.tabs.get, 99999),
    chromium: await con(chrome.tabs.sendMessage, 99999, {}),
    proxy: await con(chrome.proxy.settings.get.bind(chrome.proxy.settings), {}),
    marcadores: await con(chrome.bookmarks.search, 'x'),
    ajuste: await con(chrome.privacy.websites.doNotTrackEnabled.get, {}),
    programa: await con(chrome.runtime.sendNativeMessage, 'a.b', {}),
    puerto: await new Promise(si =>
      chrome.runtime.connectNative('a.b').onDisconnect.addListener(() => si(chrome.runtime.lastError?.message)),
    ),
  }),
  avisos: () => {
    const f = () => {};
    chrome.tabs.onCreated.addListener(f);
    const con = chrome.tabs.onCreated.hasListener(f);
    chrome.tabs.onCreated.removeListener(f);
    return [con, chrome.tabs.onCreated.hasListener(f)];
  },
  contextos: async () => {
    if (!(await chrome.offscreen.hasDocument()))
      await chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['DOM_PARSER'], justification: 'x' });
    const l = await chrome.runtime.getContexts({});
    return {
      tipos: l.map(c => c.contextType).sort(),
      oculto: (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length,
    };
  },
  captura: () => promesa(chrome.tabs.captureVisibleTab, { format: 'png' }),
  capturaJpeg: () => con(chrome.tabs.captureVisibleTab, null, { format: 'jpeg', quality: 50 }),
  pestanas: async () => ({
    aqui: (await chrome.tabs.query({ active: true, currentWindow: true })).map(t => t.url),
    marcada: (await chrome.tabs.query({ highlighted: true, currentWindow: true })).length,
    yo: (await chrome.tabs.getCurrent()) ?? null,
    idioma: await chrome.tabs.detectLanguage(),
    zoom: await chrome.tabs.getZoom(),
  }),
  mueve: async id => (await chrome.tabs.move(id, { index: 0 })).index,
  permisos: async () => [
    await chrome.permissions.contains({ origins: ['http://localhost/algo/*'] }),
    await chrome.permissions.contains({ origins: ['https://otra.com/*'] }),
  ],
  menu: async () => {
    await new Promise(si => chrome.contextMenus.create({ id: 'm', title: 'Antes', contexts: ['page'] }, si));
    await chrome.contextMenus.update('m', { title: 'Después' });
    return promesa(chrome.contextMenus.update, 'no', { title: 'x' });
  },
  descarga: async url => {
    const fin = new Promise(si => chrome.downloads.onChanged.addListener(d => si(d.state.current)));
    const id = await chrome.downloads.download({ url, filename: 'carpeta/con nombre.txt' });
    const estado = await fin;
    return {
      estado,
      d: (await chrome.downloads.search({ id }))[0],
      archivo: await promesa(chrome.downloads.download, { url: 'file:///etc/passwd' }),
    };
  },
  entra: url =>
    promesa(chrome.identity.launchWebAuthFlow, {
      url: url + encodeURIComponent(chrome.identity.getRedirectURL('vuelta')),
      interactive: true,
    }),
  panel: () => chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }),
};
chrome.runtime.onMessage.addListener(([que, ...a], _, contesta) => {
  Promise.resolve()
    .then(() => HACE[que](...a))
    .then(contesta, e => contesta({ excepcion: e.stack }));
  return true;
});
