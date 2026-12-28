// Con internet de verdad (no va con las demás): un artículo de cada web, elegido de su portada, en modo lectura. Hay que mirar las capturas.
const WEBS = [
  'https://www.eldiario.es/',
  'https://www.elmundo.es/',
  'https://www.rtve.es/noticias/',
  'https://www.20minutos.es/',
  'https://www.xataka.com/',
  'https://www.lavanguardia.com/',
  'https://www.theguardian.com/international',
  'https://www.bbc.com/mundo',
  'https://www.microsiervos.com/',
  'https://danluu.com/',
  'https://es.wikipedia.org/wiki/Faro_de_Alejandr%C3%ADa',
  'https://www.genbeta.com/',
];
require('./harness')(async ({ R, ok, dor, hasta, foto, tam }) => {
  await tam(1200, 860);
  const v = (f, x) =>
      R(
        new Function(
          '_',
          'x',
          'const v = [...globalThis.R.V.ventanas][0], p = v.actual, wc = p.vista.webContents; return ' + f,
        ),
        x,
      ),
    js = t => v('Promise.race([wc.executeJavaScript(x), new Promise(s => setTimeout(s, 6000))])', t),
    [de, a] = (process.env.PART || '0-3').split('-').map(Number);
  for (const w of WEBS.slice(de, a + 1)) {
    const n = new URL(w).hostname.replace(/^www\./, '');
    await v('void v.carga(p, x)', w);
    await dor(5000);
    if (!/wikipedia/.test(w)) {
      const u =
        await js(`[...document.links].filter(l => l.hostname.split('.').slice(-2).join() === location.hostname.split('.').slice(-2).join() && (!/bbc/.test(l.hostname) || /mundo.articles/.test(l.pathname)) && !/video|directo|live|podcast|album|#|autor|editorial|author|about|privacidad/i.test(l.href)
          && (!/^www.bbc/.test(location.hostname) || /mundo.articles/.test(l.pathname)) && l.pathname.length > (/danluu|bbc/.test(location.hostname) ? 5 : 32) && l.textContent.trim().length > (location.hostname === 'danluu.com' ? 5 : 28)).map(l => l.href)[2]`);
      if (!u) {
        ok(n, false, 'sin enlaces');
        continue;
      }
      await v('void v.carga(p, x)', u);
      await dor(5000);
    }
    const hay = await hasta(() => v('!!p.articulo'), 8000);
    await v("void process.mainModule.require(process.env.APP + '/reading/reader.js').cambia(v)");
    const entra = await hasta(() => v("wc.getURL().startsWith('ruster://lectura')"), 15000);
    await dor(2500);
    const r =
      entra &&
      (await js(`(() => { const c = document.getElementById('cuerpo'); return { titulo: document.querySelector('h1').textContent, letras: c.textContent.length, parrafos: c.querySelectorAll('p').length,
        fotos: [...c.querySelectorAll('img')].filter(i => i.naturalWidth).length, de: c.querySelectorAll('img').length, dos: document.querySelectorAll('h1').length } })()`));
    ok(n, hay && r?.letras > 800, [await v('p.url'), hay, r]);
    console.log('·', n, JSON.stringify([await v('p.url'), r]));
    foto(n.replace(/\W/g, '-'));
  }
});
