// ¿Ha roto el escudo la web? Sanas, malas por su cuenta y rotas de verdad por él: el aviso solo puede salir en las últimas.
const http = require('http'),
  TEXTO =
    '<p>' +
    'Un párrafo de texto normal, de los que llevan las noticias y los artículos de cualquier web. '.repeat(12) +
    '</p>',
  G = 'http://cdn.test:PUERTO/gtm.js',
  M = 'http://cdn.test:PUERTO/matomo.js';
const cuerpo = (t, h, c = '') =>
  `<!doctype html><meta charset=utf-8><meta name=color-scheme content="light dark"><title>${t}</title>${c}<body>${h}`;
const SANAS = {
  noticia: cuerpo('Noticia', `<h1>Titular</h1>${TEXTO}<script src="${G}"></script>`),
  corta: cuerpo('Corta', `<h1>En obras</h1><p>Volvemos pronto.</p><script src="${G}"></script>`),
  vacia: cuerpo('Vacía', ''),
  'vacia con rastreador': cuerpo('Vacía', `<script src="${G}"></script>`),
  entrar: cuerpo(
    'Entrar',
    `<form><input placeholder=Usuario><input type=password placeholder=Clave><button>Entrar</button></form><script src="${G}"></script>`,
  ),
  'rota por ella misma': cuerpo(
    'Rota',
    `<div id=a></div><script src="${G}"></script><script>noExiste.nada(); a.innerHTML = 'x'</script>`,
  ),
  'error 500': cuerpo('Error', `<h1>500</h1><script src="${G}"></script>`),
  'solo le faltan anuncios': cuerpo(
    'Anuncios',
    `<h1>Portada</h1><p>Poca cosa.</p><div class="ad-banner ads" id=ads></div><script src="${G}"></script><script src="/llena-anuncios.js"></script>`,
  ),
  'sin su aviso de cookies': cuerpo(
    'Cookies',
    `<h1>Tienda</h1><p>Abrimos el lunes.</p><script src="${M}?cookies"></script>`,
  ),
  'articulo sobre bloqueadores': cuerpo(
    'Artículo',
    `<article><h1>Cómo desactivar el bloqueador de anuncios</h1><p>Para desactivar tu adblock, abre el menú y deshabilita el bloqueador de publicidad. </p>${TEXTO}</article><script src="${G}"></script>`,
  ),
  'articulo corto sobre bloqueadores': cuerpo(
    'Artículo',
    `<article><h1>Adblock</h1><p>Hoy hablamos de desactivar el bloqueador de anuncios.</p></article>`,
  ),
  dialogo: cuerpo(
    'Diálogo',
    `${TEXTO}<div style="position:fixed;inset:20%;background:#fff;color:#000">Suscríbete a nuestro boletín de cada semana <button>Vale</button></div><script src="${G}"></script>`,
  ),
  foto: cuerpo('Foto', `<img src=/foto.svg style="width:90vw;height:80vh"><script src="${G}"></script>`),
  juego: cuerpo(
    'Juego',
    `<canvas width=900 height=600 style="width:90vw;height:80vh;background:#357"></canvas><script src="${G}"></script>`,
  ),
  lenta: cuerpo(
    'Lenta',
    `<div id=a></div><script src="${G}"></script><script>setTimeout(() => { a.innerHTML = '${TEXTO}' }, 1500)</script>`,
  ),
  'otra cada vez': cuerpo(
    'Azar',
    `<div id=a></div><script src="${G}"></script><script>if (!localStorage.v && Math.random() < 2 && document.cookie.includes('v=')) a.innerHTML = '${TEXTO}'; document.cookie = 'v=1'</script>`,
  ),
  'con cortina de color': cuerpo(
    'Cortina',
    `${TEXTO}<div style="position:fixed;inset:0;background:#0009"></div><script src="${G}"></script>`,
  ),
  'manda a entrar': cuerpo('Entrar', `<p>Entra</p><script src="${G}"></script><script src="${M}?salta"></script>`),
};
const ROTAS = {
  'el contenido lo pone lo cortado': cuerpo('Rota 1', `<div id=a></div><script src="${G}?pinta"></script>`),
  'espera a lo cortado para verse': cuerpo(
    'Rota 2',
    `<div id=t style="opacity:0"><h1>Titular</h1>${TEXTO}</div><script src="${G}?ensena"></script>`,
  ),
  'falla sin lo cortado': cuerpo(
    'Rota 3',
    `<div id=a></div><script src="${G}?capa"></script><script>capa.push({}); a.innerHTML = '<h1>Tienda</h1>${TEXTO}'</script>`,
  ),
  'telón que no se levanta': cuerpo(
    'Rota 4',
    `${TEXTO}<div id=telon style="position:fixed;inset:0;background:#fff"></div><script src="${G}?telon"></script>`,
  ),
  'muro encima': cuerpo(
    'Rota 5',
    `${TEXTO}<div id=muro hidden style="position:fixed;inset:15%;background:#fff;color:#000;padding:30px"><h2>Hemos detectado un bloqueador de anuncios</h2><p>Desactiva tu adblock para seguir leyendo.</p></div><script src="${G}?capa"></script><script>if (!window.capa) muro.hidden = false</script>`,
  ),
  'muro en vez de la web': cuerpo(
    'Rota 6',
    `<main id=a>${TEXTO}</main><script src="${G}?capa"></script><script>if (!window.capa) a.innerHTML = '<h1>Please disable your ad blocker</h1><p>We rely on ads. Turn off your adblocker and reload.</p>'</script>`,
  ),
  'sin estilos': cuerpo('Rota 7', `<h1>Portada</h1>${TEXTO}`, `<link rel=stylesheet href="${M}?css">`),
};
const GUION = {
  '?pinta': `a.innerHTML='<h1>Hola</h1>${TEXTO}'`,
  '?ensena': `t.style.opacity=1`,
  '?capa': `window.capa=[]`,
  '?telon': `telon.remove()`,
  '?cookies': `document.body.insertAdjacentHTML('beforeend','<div id=cookie-consent class=cookie-banner>${TEXTO}</div>')`,
  '?salta': `location.href='/s/entrar'`,
};
require('./harness')(async ({ a, R, ok, dor, hasta, barra, foto, tam, mira, TEMA }) => {
  let puerto;
  const pedidas = [];
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x'),
      n = decodeURIComponent(u.pathname.slice(3)),
      g = /^\/(gtm|matomo)\.js/.test(u.pathname);
    pedidas.push([q.headers.host + q.url, q.headers.cookie || '']);
    if (g) {
      r.writeHead(200, { 'content-type': u.search === '?css' ? 'text/css' : 'text/javascript' });
      return r.end(u.search === '?css' ? 'body{font:16px serif;margin:40px}h1{color:#357}' : GUION[u.search] || '');
    }
    if (u.pathname === '/llena-anuncios.js') {
      r.writeHead(200, { 'content-type': 'text/javascript' });
      return r.end(`ads.innerHTML='${TEXTO}'`);
    }
    if (u.pathname === '/foto.svg') {
      r.writeHead(200, { 'content-type': 'image/svg+xml' });
      return r.end(
        '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600" fill="#579"/></svg>',
      );
    }
    const h = (u.pathname.startsWith('/s/') ? SANAS : u.pathname.startsWith('/r/') ? ROTAS : {})[n];
    r.writeHead(!h ? 404 : n === 'error 500' ? 500 : 200, { 'content-type': 'text/html; charset=utf-8' });
    r.end((h || 'nada').replaceAll('PUERTO', puerto));
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  puerto = s.address().port;
  await tam(1200, 860);
  await R(() => {
    const X = process.mainModule.require(process.env.APP + '/shield/broken-site.js');
    Object.assign(X.mandos, { quieta: 500, espera: 900, asienta: 1000 });
    R.X = X;
  });
  const abre = async (v, host, k, n) => {
      await R(
        (_, [i, u]) => {
          const v = [...R.V.ventanas].at(i);
          v.carga(v.actual, u);
        },
        [v, `http://${host}.test:${puerto}/${k}/${encodeURIComponent(n)}`],
      );
    },
    rota = i =>
      R((_, i) => {
        const v = [...R.V.ventanas].at(i),
          b = v.banda;
        return !!v.actual?.rota && !!b?.getVisible();
      }, i),
    limpio = t =>
      t
        .normalize('NFD')
        .replace(/[^a-z0-9]/gi, '')
        .toLowerCase();
  const banda = () => a.windows().findLast(p => !p.isClosed() && /broken-site-bar\.html/.test(p.url()));
  if (process.env.PART !== 'detected') {
    // Varias ventanas a la vez, para no tardar: cada una con sus webs. Se espera de sobra a que el aviso pudiera salir.
    await R(() => {
      for (let i = 0; i < 3; i++) new R.V.Ventana().nueva();
    });
    await dor(900);
    const l = Object.keys(SANAS);
    for (let i = 0; i < l.length; i += 4) {
      const g = l.slice(i, i + 4);
      await Promise.all(g.map((n, j) => abre(j, 's' + limpio(n), 's', n)));
      await dor(9500);
      for (const [j, n] of g.entries()) ok('sana, callado: ' + n, !(await rota(j)));
    }
    const con = pedidas.filter(x => x[0].startsWith('cdn.test'));
    console.log('· ensayos que han llegado a abrirse sin escudo:', con.length);
    ok(
      'nada de galletas en los ensayos',
      con.every(x => !x[1]),
      con,
    );
    ok(
      'direcciones de un solo uso, ni tocarlas',
      await R(
        () =>
          [
            'https://a.test/x?token=1',
            'https://a.test/confirm/99',
            'https://a.test/?code=2',
            'https://a.test/logout',
          ].every(R.X.intocable) && !['https://a.test/noticia?id=4', 'https://a.test/'].some(R.X.intocable),
      ),
    );
    await R(
      (_, u) => {
        const v = R.V.privada('about:blank');
        v.tor = true;
        v.carga(v.actual, u);
      },
      `http://contor.test:${puerto}/r/${encodeURIComponent('sin estilos')}`,
    );
    const n0 = pedidas.filter(x => x[0].startsWith('cdn.test')).length;
    await dor(5000);
    ok(
      'con Tor no se ensaya nada',
      pedidas.filter(x => x[0].startsWith('cdn.test')).length === n0 && !(await rota(-1)),
    );
  } else {
    let i = 0;
    for (const n of Object.keys(ROTAS)) {
      const h = 'r' + limpio(n).slice(0, 14);
      // La anterior también estaba rota: que no cuente su aviso.
      await R(() => {
        [...R.V.ventanas][0].actual.rota = '';
      });
      await abre(0, h, 'r', n);
      if (n === 'muro encima') {
        const quitado = () =>
          R(() =>
            [...R.V.ventanas][0].wc.executeJavaScript(
              "document.querySelector('#muro')?.hidden === false && !muro.checkVisibility()",
            ),
          );
        ok('el muro de encima se quita solo, sin avisar', (await hasta(quitado, 8000)) && !(await rota(0)));
        continue;
      }
      const esta = () =>
        R((_, h) => {
          const p = [...R.V.ventanas][0].actual;
          return p.url.includes(h) && !p.cargando && !!p.rota;
        }, h);
      ok(
        'rota, avisa: ' + n,
        await hasta(async () => (await esta()) && rota(0), 22000),
        await R(async () => {
          const v = [...R.V.ventanas][0];
          return [v.actual.cortados, v.actual.quitados, await R.X.mide(v.wc)];
        }),
      );
      if (!i++) continue;
    }
    await dor(500);
    const b = banda();
    for (const [w, h] of [
      [1360, 900],
      [900, 640],
      [560, 460],
    ]) {
      await tam(w, h);
      await dor(200);
      await mira('banda ' + w, b);
      foto('banda-' + w);
    }
    await tam(1200, 860);
    ok(
      'pide perdón y ofrece recargar',
      /Perdona, puede que el escudo haya estropeado esta web/.test(await b.innerText('p')) &&
        (await b.innerText('#si')) === 'Recargar',
    );
    ok('no tapa: solo 44 de alto', (await R(() => [...R.V.ventanas][0].banda.getBounds().height)) === 44);
    ok('no roba el teclado', await R(() => ![...R.V.ventanas][0].banda.webContents.isFocused()));
    const o = await R(() => new URL([...R.V.ventanas][0].actual.url).origin);
    await b.click('#si');
    await dor(1500);
    ok('la añade a las excepciones', await R((_, o) => R.D.datos().sinEscudo.includes(o), o));
    ok(
      'y ya se ve bien',
      (await R(async () => (await R.X.mide([...R.V.ventanas][0].wc)).pelada)) === false && !(await rota(0)),
    );
    foto('arreglada');
    const n = 'el contenido lo pone lo cortado';
    // Si la página vuelve a acabar de cargar a mitad del ensayo, se empieza otro: no vale darla por mirada.
    await abre(0, 'doble', 'r', n);
    ok(
      'empieza el ensayo',
      await hasta(() => R(({ BrowserWindow }) => BrowserWindow.getAllWindows().some(w => !w.isVisible())), 22000),
    );
    await R(() => {
      const v = [...R.V.ventanas][0];
      R.X.mira(v, v.actual);
    });
    ok('avisa aunque cargue dos veces', await hasta(() => rota(0), 22000));
    // Cerrarla: no insiste, ni al volver.
    await abre(0, 'otra', 'r', n);
    ok('sale en otra web', await hasta(() => rota(0), 22000));
    await banda().click('#no');
    await dor(300);
    ok('se cierra', !(await rota(0)));
    await R(() => {
      R.X.mandos.quieta = 300;
    });
    await abre(0, 'otra', 'r', 'sin estilos');
    await dor(9000);
    ok('y no insiste en esa web', !(await rota(0)));
    ok('sin tocar el escudo', await R(() => !JSON.stringify(R.D.datos().sinEscudo).includes('otra.test')));
    // En incógnito también, pero sin apuntarlo.
    await R(
      (_, u) => {
        R.V.privada(u);
      },
      `http://incog.test:${puerto}/r/${encodeURIComponent(n)}`,
    );
    ok('en incógnito avisa', await hasta(() => rota(-1), 22000));
    await hasta(() => a.windows().filter(p => !p.isClosed() && /broken-site-bar\.html/.test(p.url())).length === 2);
    foto('banda-incognito');
    await banda().click('#si');
    await dor(1500);
    ok(
      'y arregla',
      await hasta(
        async () =>
          !(await rota(-1)) && (await R(async () => (await R.X.mide([...R.V.ventanas].at(-1).wc))?.texto)) > 500,
      ),
      await R(async () => [[...R.V.ventanas].length, await R.X.mide([...R.V.ventanas].at(-1).wc)]),
    );
    ok(
      'sin dejar rastro',
      await R(() => !JSON.stringify(R.D.datos()).includes('incog.test')),
      await R(() => JSON.stringify(R.D.datos()).slice(0, 1500)),
    );
  }
  s.closeAllConnections();
  s.close();
});
