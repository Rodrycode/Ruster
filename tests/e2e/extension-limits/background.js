// La misma en las dos: apunta todo lo que le llega.
const oido = [];
try {
  chrome.cookies.onChanged.addListener(c => oido.push(['cookies', c]));
} catch {}
chrome.tabs.onUpdated.addListener((...a) => oido.push(['tabs', a]));
try {
  chrome.webNavigation.onCommitted.addListener(a => oido.push(['nav', a]));
} catch {}
chrome.runtime.onMessage.addListener((m, _, contesta) => contesta(oido));
