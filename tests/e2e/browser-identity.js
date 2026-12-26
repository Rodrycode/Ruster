// Cómo se presenta Ruster (también desde los «service workers»), privadas sin sugerencias, buscador con Tor y borrar el historial.
const http = require('http');
require('./harness')(async ({ a, R, ok, dor, hasta, barra, panel, foto, va, U }) => {
  const l = [],
    h = http.createServer((q, r) => {
      l.push([q.url, q.headers['user-agent']]);
      const js = q.url.startsWith('/s.js');
      r.writeHead(200, { 'content-type': js ? 'text/javascript' : 'text/html' });
      r.end(
        js
          ? 'oninstall=()=>skipWaiting();onactivate=e=>e.waitUntil(fetch("/desde-sw"));onmessage=e=>e.source.postMessage(navigator.userAgent)'
          : '<title>quien</title>hola',
      );
    });
  await new Promise(s => h.listen(0, '127.0.0.1', s));
  const S = `http://localhost:${h.address().port}/`,
    MAL = /Ruster|Electron/i;
  const mira = async (p, n) => {
    l.length = 0;
    const x = await p.evaluate(async () => {
      const g = await navigator.serviceWorker.register('/s.js?' + Math.random());
      const w = g.installing || g.active;
      await new Promise(s => {
        const m = () => w.state === 'activated' && s();
        w.onstatechange = m;
        m();
      });
      const sw = await new Promise(s => {
        navigator.serviceWorker.onmessage = e => s(e.data);
        navigator.serviceWorker.startMessages();
        w.postMessage(1);
      });
      return [navigator.userAgent, sw];
    });
    await hasta(() => l.some(y => y[0] === '/desde-sw'));
    ok(
      n + ': Chrome en todas partes',
      x.every(y => /Chrome\/\d+/.test(y) && !MAL.test(y)) && l.length > 1 && !l.some(y => MAL.test(y[1])),
      [x, l],
    );
  };
  await mira(await va(S), 'normal');
  // Visitas de mentira para que haya algo que sugerir.
  await R(() => {
    for (const n of ['uno', 'dos', 'tres']) R.D.visita(`https://zanzibar-${n}.test/`, 'Zanzibar ' + n);
  });
  const sug = () =>
    R(() => {
      const v = [...R.V.ventanas].at(-1);
      return v.abierto?.tipo === 'sugerencias' ? v.abierto.datos.lista.filter(x => x.tipo === 'web').length : null;
    });
  await barra.evaluate(() => ruster.di('escribe', { t: 'zanz', x: 100, w: 400, i: -1 }));
  await dor(300);
  ok('en la normal sí sugiere', (await sug()) === 3, await sug());
  await R(() => [...R.V.ventanas][0].cierraPanel());
  const cierra = async () => {
      await R(() => {
        return R.cierra(...[...R.V.ventanas].slice(1));
      });
      await dor(400);
    },
    bar = () => hasta(() => a.windows().findLast(p => !p.isClosed() && /toolbar\.html.*privada/.test(p.url())));
  for (const [n, abre] of [
    [
      'incógnito',
      () =>
        R((_, u) => {
          R.V.privada(u);
        }, S),
    ],
    [
      'tor',
      () =>
        R(() => {
          R.V.conTor();
        }),
    ],
  ]) {
    await abre();
    await dor(1200);
    const b = await bar();
    await b.fill('#u', 'zanz');
    await dor(500);
    ok(
      n + ': no sugiere nada',
      (await sug()) === null &&
        !(await R(() => {
          const v = [...R.V.ventanas].at(-1);
          return v.panel.getVisible() && v.enPanel?.tipo === 'sugerencias';
        })),
      await sug(),
    );
    foto('sin-' + n);
    if (n === 'incógnito') {
      const p = a.windows().findLast(p => p.url() === S);
      await mira(p, n);
      await R(() => {
        [...R.V.ventanas].at(-1).nueva();
      });
      await dor(600);
    }
    const ini = await hasta(() => a.windows().findLast(p => p.url().startsWith('ruster://inicio'))),
      t = await ini.evaluate(() => [
        document.querySelectorAll('.col, .fila').length,
        document.querySelector('input').placeholder,
        document.getElementById('r').hidden,
      ]);
    ok(n + ': el inicio no enseña lo visitado', t[0] === 0 && t[2], t);
    ok(n + ': buscador', n !== 'tor' || t[1] === 'Busca en DuckDuckGo', t);
    await b.fill('#u', 'gatos con botas');
    await b.press('#u', 'Enter');
    // Google cambia la dirección enseguida, o pide un captcha: vale la que tuvo primero.
    const u = await hasta(() =>
      R(() => {
        const { url } = [...R.V.ventanas].at(-1).actual;
        return /gatos/.test(url) && url;
      }),
    );
    ok(
      n + ': dónde busca',
      n === 'tor'
        ? /^https:\/\/duckduckgo\w+\.onion\/\?q=gatos%20con%20botas$/.test(u)
        : u.startsWith('https://www.google.com/search?q=') ||
            u.startsWith('https://www.google.com/sorry/index?continue=https://www.google.com/search'),
      u,
    );
    ok(
      n + ': no queda en el historial',
      !(await R(() =>
        R.D.datos().historial.some(x => /gatos|localhost/.test(x.url) && !/localhost:\d+\/$/.test(x.url)),
      )),
    );
    await cierra();
  }
  let p = await va('ruster://historial/');
  await dor(500);
  const bo = p.locator('button.peligro');
  ok('está el botón de borrarlo todo', (await bo.innerText()) === 'Borrar todo el historial');
  foto('historial');
  await bo.click();
  ok('pide confirmar', /Seguro/.test(await bo.innerText()) && (await R(() => R.D.datos().historial.length)) > 0);
  foto('historial-seguro');
  await bo.click();
  await dor(500);
  ok(
    'lo borra',
    (await R(() => R.D.datos().historial.length)) === 0 &&
      !(await p.locator('button.peligro').count()) &&
      /Aquí saldrán/.test(await p.innerText('main')),
  );
  foto('historial-vacio');
  h.closeAllConnections();
  h.close();
});
