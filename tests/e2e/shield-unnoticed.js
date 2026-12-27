// Las formas conocidas de notar el escudo, una por página: ninguna debe notarlo. Y lo que se parece a un cartel pero no lo es, no se toca.
// Con nombres inventados: el arreglo no depende de la web. Lo que se pide a redes de anuncios lo contesta el escudo antes de salir.
const http = require('http'),
  RED = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js',
  SECA = 'https://client.aps.amazon-adsystem.com/publisher.js', // Las listas la cortan sin dar nada a cambio.
  GPT = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
const cebo = (estilo, mira, dentro = '') => `const b = document.createElement('div');
  b.className = 'ad_banner ad_300x250 text-ad adsbox ad-banner';
  b.innerHTML = '${dentro}';
  b.style.cssText = '${estilo}';
  document.body.append(b);
  const mira = () => ${mira};
  // Al ponerlo, un poco después y cuando las reglas ya están.
  const ya = mira();
  setTimeout(() => { const luego = mira(); setTimeout(() => fin(ya || luego || mira()), 1300) }, 200);`;
const guion = (u, mal) => `const s = document.createElement('script');
  s.src = '${u}';
  s.onload = () => setTimeout(() => fin(${mal}), 300);
  s.onerror = () => fin(true);
  document.head.append(s);`;
const pide = (u, mal, o = '{}') => `fetch('${u}', ${o}).then(r => fin(${mal}), () => fin(true));`;
const xhr = (u, mal) => `const x = new XMLHttpRequest();
  x.open('GET', '${u}');
  x.onload = () => fin(${mal});
  x.onerror = () => fin(true);
  x.send();`;
const LEJOS = 'position:absolute;left:-10000px;top:-10000px;width:1px;height:1px';
const NOTA = {
  'cebo: alto y ancho': cebo(LEJOS, '!b.offsetHeight || !b.offsetWidth || !b.clientHeight || !b.offsetParent'),
  'cebo: estilo': cebo(
    'position:absolute;left:-9999px;height:10px',
    "getComputedStyle(b).display === 'none' || getComputedStyle(b).getPropertyValue('display') === 'none'",
    '&nbsp;',
  ),
  'cebo: rectángulo y visibilidad': cebo(
    'position:absolute;top:-500px;width:10px;height:10px',
    '!b.getBoundingClientRect().height || !b.getClientRects().length || !b.checkVisibility()',
  ),
  'cebo: con el estilo en una hoja': `document.head.insertAdjacentHTML('beforeend', '<style>.lejos{position:absolute;left:-3000px;width:5px;height:5px}</style>');
    const b = document.createElement('div');
    b.className = 'lejos ad_banner adsbox';
    document.body.append(b);
    setTimeout(() => fin(!b.offsetHeight || getComputedStyle(b).display === 'none'), 1300);`,
  'cebo: vacío y en su sitio': `const e = document.createElement('div');
    e.innerHTML = '<div id="adHeader"></div><div id="ad-leaderboard"></div><div id="Ad_Top"></div>';
    document.body.append(e);
    setTimeout(() => fin([...e.children].some(x => !x.offsetParent)), 1300);`,
  'fetch: falla': pide(RED, '!r.ok'),
  'fetch: HEAD sin permisos': pide(SECA, 'false', "{ method: 'HEAD', mode: 'no-cors', cache: 'no-store' }"),
  'fetch: otra dirección': pide(SECA, `r.redirected || r.url !== '${SECA}'`),
  XMLHttpRequest: xhr(SECA, `x.status !== 200 || x.responseURL !== '${SECA}'`),
  'guion de anuncios': guion(GPT, 'false'),
  'guion de otra red': guion('https://cdn.taboola.com/libtrc/x/loader.js', 'false'),
  'guion cebo de la propia web': guion('/js/prebid-ads.js', '!window.canRunAds'),
  'versión de Google Ads': guion(GPT, '!googletag.apiReady || !googletag.getVersion()'),
  'AdSense sin cargar':
    `document.body.insertAdjacentHTML('beforeend', '<ins class=adsbygoogle style="display:block;height:90px"></ins>');` +
    guion(RED, "!window.adsbygoogle?.loaded || document.querySelector('ins').dataset.adStatus === 'unfilled'"),
  'imagen de anuncios': `const i = new Image();
    i.onload = () => fin(false);
    i.onerror = () => fin(true);
    i.src = 'https://ad.doubleclick.net/ddm/ad/x.gif';`,
  'hojas de estilo añadidas': `document.body.insertAdjacentHTML('beforeend', '<div class="ad-banner adsbox">x</div>');
    setTimeout(() => fin(document.adoptedStyleSheets.length > 0 || document.styleSheets.length > 0), 900);`,
  'funciones cambiadas': `const f = [fetch, getComputedStyle, Element.prototype.getBoundingClientRect,
      Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight').get];
    fin(f.some(x => !/\\[native code\\]/.test(Function.prototype.toString.call(x))));`,
};
const TEXTO = `<p>${'Un párrafo de los que lleva cualquier noticia. '.repeat(25)}</p>`,
  ALTO = `<div style="height:3000px">${TEXTO}</div>`,
  VELO = 'position:fixed;inset:0;background:#000c;z-index:9999',
  CAJA = 'position:fixed;top:20%;left:20%;width:50%;background:#fff;z-index:10000;padding:30px';
const flota = t => `${ALTO}<div id=x style="${CAJA}">${t}</div>`;
const CON_VELO = 'español, con velo y sin poder bajar';
const CARTEL = {
  [CON_VELO]: `<style>body{overflow:hidden}</style>${ALTO}<div id=velo style="${VELO}"></div>
    <div id=x style="${CAJA}"><h2>Hemos detectado un bloqueador de anuncios</h2><p>Desactívalo para seguir leyendo.</p></div>`,
  'inglés, en un diálogo': `${ALTO}<dialog id=x><p>Please disable your ad blocker to continue.</p></dialog><script>x.showModal()</script>`,
  catalán: flota("Sembla que fas servir un bloquejador. Desactiva l'adblock per continuar."),
  francés: flota('Vous utilisez un bloqueur de publicité. Veuillez le désactiver.'),
  alemán: flota('Bitte deaktivieren Sie Ihren Adblocker.'),
  italiano: flota('Abbiamo rilevato un adblock. Disattivalo per continuare.'),
  portugués: flota('Detectámos um bloqueador de anúncios. Desative-o para continuar.'),
  ruso: flota('Отключите блокировщик рекламы, чтобы продолжить.'),
  'en línea, con su nombre': `<div id=x class=adblock-warning>We have detected that you are using an AdBlock.</div>${ALTO}`,
  'en línea, con nombres al azar': `<h1>Foro</h1>${TEXTO}<div><div id=x class=aQzXy><div class=k9s>Bloqueador de anuncios detectado</div>
    <div class=pQ>Participar es gratuito. La publicidad nos permite cubrir los gastos.</div></div></div>${ALTO}`,
  'dentro de una sombra': `${flota('')}<script>x.attachShadow({ mode: 'open' }).innerHTML = '<p>Desactiva tu bloqueador de anuncios para seguir</p>'</script>`,
  'en un marco de otra web': flota('<iframe src="http://cartel.test:PUERTO/marco" width=600 height=300></iframe>'),
  tarde: `${ALTO}<script>setTimeout(() => document.body.insertAdjacentHTML('beforeend',
    '<div id=x style="${CAJA}">Parece que usas un bloqueador de anuncios. Desactívalo.</div>'), 1500)</script>`,
};
const SANO = {
  'artículo sobre bloqueadores': `<article id=x><h1>Cómo desactivar el bloqueador de anuncios</h1>${TEXTO}</article>`,
  'comentario de un foro': `<div id=x class=post><p>Voy a desactivar el bloqueador de anuncios, no lo uso.</p></div>${TEXTO}`,
  'mensaje de un foro': `<div class=message-body><div id=x>Me sale: Bloqueador de anuncios detectado. ¿Qué hago?</div></div>${TEXTO}`,
  'enlace a una noticia': `<h2><a id=x href=/>Bloqueador de anuncios detectado: qué significa</a></h2>${TEXTO}`,
  titular: `<h1 id=x>Así te dicen que tienes un bloqueador de anuncios detectado</h1>${TEXTO}`,
  boletín: flota('Suscríbete a nuestro boletín<input type=email>'),
  'cortina que bloquea la luz': flota('Cortina bloqueadora de luz. Utiliza el código HOY.'),
  'entrada con contraseña': flota('Desactiva tu bloqueador de anuncios si falla<input type=password>'),
  'cabecera fija': `<header id=x style="position:fixed;top:0;left:0;right:0">Noticias Deportes Bloque de anuncios clasificados</header>${ALTO}`,
};
// Como las de verdad: al pulsar Escape, la web la quita y deja bajar.
const ventana = texto =>
  `<div id=v role=dialog style="${CAJA}">${texto}<div id=div-gpt-ad-1></div></div><script>
    document.addEventListener('keydown', e => e.key === 'Escape' && (v.remove(), (document.body.style.overflow = 'auto')))
  </script>`;
// Se quedan sin poder bajar, como cuando se quita un aviso de cookies: solo se sueltan si no hay nada encima que lo explique.
const TRABADA = {
  'con una cabecera fija alta': [
    true,
    `<header style="position:fixed;top:0;left:0;right:0;height:210px;background:#fff">Noticias</header>`,
  ],
  'con una barra abajo': [true, `<div style="position:fixed;bottom:0;left:0;right:0;height:230px">Suscríbete</div>`],
  'con una franja debajo de la cabecera': [
    true,
    `<div style="position:fixed;top:25%;left:0;right:0;margin-top:-30px;height:64px;background:#fff">Rebajas</div>`,
  ],
  'con la página clavada': [
    true,
    `<style>html{height:100vh}body{position:fixed!important;top:0;left:0;right:0;overflow:hidden!important}</style>`,
  ],
  'con una ventana de publicidad vacía': [true, ventana('')],
  'con una ventana de publicidad que dice algo': [false, ventana('Elige una opción para seguir')],
  'con un aviso a la vista': [false, `<div style="${CAJA}">Elige una opción para seguir</div>`],
  'con un velo': [false, `<div style="${VELO}"></div>`],
};
const ANUNCIOS = `<h1>Noticias</h1>${TEXTO}
  <div id=lleno class=ad_banner><img src=https://ad.doubleclick.net/x.gif width=300 height=250></div>
  <div id=hueco class=ad_300x250 style="width:300px;height:250px"></div>
  <div id=corrido class=ad_banner style="position:relative;left:-10px;width:300px;height:250px"></div>
  <img id=suelta src=https://ad.doubleclick.net/y.gif width=300 height=250>
  <p id=sano>Final</p>
  <script>fetch('https://cdn.taboola.com/datos.json').then(() => (window.dato = 'pasa'), () => (window.dato = 'cortado'))</script>
  <script src=/js/ads.js></script>`;
require('./harness')(async ({ a, R, ok, hasta, dor, va, foto }) => {
  // Como en browser-identity: que no se coja la copia que abre a escondidas el detector de webs rotas.
  await R(() => {
    process.mainModule.require(process.env.APP + '/shield/broken-site.js').mandos.quieta = 1e9;
  });
  const trabada = Object.fromEntries(
    Object.entries(TRABADA).map(([k, [, h]]) => [k, `<style>body{overflow:hidden}</style>${h}${ALTO}`]),
  );
  trabada['al mirarla'] =
    `<h1>Noticias</h1>${ALTO}<script>document.addEventListener('visibilitychange', () => (document.body.style.overflow = 'hidden'))</script>`;
  const TODO = { nota: NOTA, cartel: CARTEL, sano: SANO, trabada },
    s = http.createServer((q, r) => {
      const [, k, n] = q.url.split('/'),
        h = TODO[k]?.[decodeURIComponent((n || '').split('?')[0])],
        js = { 'prebid-ads.js': 'window.canRunAds = true;', 'ads.js': "window.malo = 'https://red.test/a'" }[n];
      if (k === 'js') {
        r.writeHead(200, { 'content-type': 'text/javascript' });
        return r.end(js);
      }
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      r.end(
        '<!doctype html><title>x</title><body>' +
          (k === 'marco'
            ? '<p>Hemos visto que utilizas un bloqueador de anuncios. Desactívalo para seguir.</p>'
            : k === 'nota'
              ? `<p>Hola</p><script>window.fin = x => { window.nota ??= !!x }</script><script>${h}</script>`
              : (h || ANUNCIOS).replace('PUERTO', s.address().port)),
      );
    });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://periodico.test:${s.address().port}/`,
    abre = (k, n) => va(`${U}${k}/${encodeURIComponent(n)}`);
  for (const n in NOTA) {
    const w = await abre('nota', n),
      r = await hasta(async () => String(await w.evaluate(() => window.nota)).replace('undefined', ''));
    ok('no lo nota: ' + n, r === 'false', r);
  }
  const seVe = w => w.evaluate(() => document.getElementById('x')?.checkVisibility());
  for (const n in CARTEL) {
    const w = await abre('cartel', n);
    if (n === 'tarde') await hasta(() => w.evaluate(() => !!document.getElementById('x')));
    ok('quita el cartel: ' + n, await hasta(async () => (await seVe(w)) === false));
    if (n !== CON_VELO) continue;
    const baja = () =>
      w.evaluate(() => {
        scrollTo(0, 500);
        return scrollY > 100 && !document.getElementById('velo').checkVisibility();
      });
    ok('se lleva el velo y deja bajar', await hasta(baja));
    foto('cartel');
  }
  for (const n in SANO) {
    const w = await abre('sano', n);
    await dor(1800);
    ok('no toca: ' + n, (await seVe(w)) === true);
  }
  // Con la rueda: scrollTo mueve la página aunque quien la usa no pueda.
  for (const [n, [suelta]] of Object.entries(TRABADA)) {
    const w = await abre('trabada', n),
      baja = async () => {
        await w.mouse.move(600, 400);
        await w.mouse.wheel(0, 500);
        await dor(200);
        return w.evaluate(() => scrollY > 100);
      };
    if (suelta) ok('deja bajar: ' + n, await hasta(baja));
    else {
      await dor(6000);
      ok('sigue bloqueada: ' + n, !(await baja()));
    }
  }
  // En una pestaña que no se ha mirado nunca la pantalla mide cero: no es que no haya aviso.
  {
    const u = `${U}trabada/${encodeURIComponent('con un aviso a la vista')}?fondo`;
    await R((_, u) => {
      [...R.V.ventanas][0].nueva(u, { delante: false });
    }, u);
    const w = await hasta(() => a.windows().findLast(p => !p.isClosed() && p.url() === u));
    await dor(6500);
    ok(
      'de fondo no se suelta',
      await w.evaluate(() => innerWidth === 0 && getComputedStyle(document.body).overflowY === 'hidden'),
    );
  }
  // El aviso sale al mirar la pestaña, con los intentos del principio ya pasados. Playwright la da siempre por visible: se avisa a mano.
  {
    const w = await abre('trabada', 'al mirarla');
    await dor(21500);
    await w.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await dor(5000);
    ok(
      'deja bajar: bloqueada al mirarla',
      await w.evaluate(() => getComputedStyle(document.body).overflowY === 'auto'),
    );
  }
  const w = await va(U + 'anuncios');
  await dor(1500);
  for (const id of ['lleno', 'hueco', 'corrido', 'suelta'])
    ok('sigue escondido: ' + id, await w.evaluate(id => !document.getElementById(id).offsetHeight, id));
  ok(
    'si la web pone otra imagen, vuelve',
    await w
      .evaluate(() => {
        const i = document.getElementById('suelta');
        i.src =
          'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><rect width="50" height="50"/></svg>';
        return i.decode();
      })
      .then(() => hasta(() => w.evaluate(() => document.getElementById('suelta').offsetHeight === 250))),
  );
  ok('lo demás se ve', await w.evaluate(() => document.getElementById('sano').offsetHeight > 0));
  ok('los datos de anuncios se cortan', await hasta(() => w.evaluate(() => window.dato === 'cortado')));
  ok('se cuenta como quitado', await R(() => [...R.V.ventanas][0].actual.quitados >= 3));
  foto('anuncios');
  s.closeAllConnections();
  s.close();
});
