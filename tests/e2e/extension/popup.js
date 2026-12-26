// Lo que una extensión con malas ideas intentaría.
const prueba = async (n, f) => {
  try {
    return [n, await f()];
  } catch (e) {
    return [n, 'no: ' + e.message];
  }
};
window.intenta = async otra =>
  Object.fromEntries(
    await Promise.all([
      prueba('pestanas', async () => (await chrome.tabs.query({})).map(t => t.url + t.title)),
      prueba('lee', async () => (await fetch('ruster://claves/')).text()),
      prueba('marco', async () => {
        const f = document.createElement('iframe');
        f.src = 'ruster://claves/';
        document.body.append(f);
        await new Promise(r => setTimeout(r, 700));
        const d = f.contentDocument?.body?.innerText || '';
        f.remove();
        return d;
      }),
      prueba('abre', async () => !!(await chrome.tabs.create({ url: 'ruster://ajustes/' }))),
      prueba('archivo', async () => !!(await chrome.tabs.create({ url: 'file:///etc/hostname' }))),
      prueba('lleva', async () => !!(await chrome.tabs.update(otra, { url: 'ruster://claves/' }))),
      prueba('programa', async () => {
        const p = chrome.runtime.connectNative('nada');
        return new Promise(r => {
          p.onDisconnect.addListener(() => r('no: se corta'));
          setTimeout(() => r('no contesta'), 800);
        });
      }),
      prueba('galletas', async () => (await chrome.cookies.getAll({})).map(c => c.domain)),
    ]),
  );
