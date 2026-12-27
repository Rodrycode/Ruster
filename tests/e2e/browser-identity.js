// Cómo se presenta Ruster (también desde los «service workers»), privadas sin sugerencias, buscador con Tor y borrar el historial.
const http = require('http');
require('./harness')(async ({ a, R, ok, dor, hasta, barra, panel, foto, va, U }) => {
  // El detector de webs rotas abre a escondidas la misma dirección, y en un equipo lento se cogería esa página en vez de la buena.
  await R(() => {
    process.mainModule.require(process.env.APP + '/shield/broken-site.js').mandos.quieta = 1e9;
  });
  const l = [],
    h = http.createServer((q, r) => {
      l.push([q.url, q.headers['user-agent'], 'http://' + q.headers.host, q.headers]);
      if (q.url.startsWith('/ir?')) {
        r.writeHead(302, { location: q.url.slice(4) });
        return r.end();
      }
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
  // Lo que lleva cualquier Chromium y Electron no manda. Tiene que decir lo mismo que la página.
  {
    const p = await va(S + 'pnormal'),
      c = l.find(y => y[0] === '/pnormal')?.[3] || {},
      j = await p.evaluate(() => {
        const d = navigator.userAgentData;
        return {
          marcas: d.brands.map(b => `"${b.brand}";v="${b.version}"`).join(', '),
          movil: d.mobile ? '?1' : '?0',
          sistema: `"${d.platform}"`,
          nombre: navigator.userAgent,
        };
      });
    ok(
      'las cabeceras Sec-CH-UA dicen lo mismo que la página',
      c['sec-ch-ua'] === j.marcas && c['sec-ch-ua-mobile'] === j.movil && c['sec-ch-ua-platform'] === j.sistema,
      [c, j],
    );
    ok('la versión, recortada', /Chrome\/\d+\.0\.0\.0 /.test(j.nombre) && c['user-agent'] === j.nombre, j.nombre);
    await p.evaluate(() => fetch('/pistas-fetch'));
    ok('también en lo que pide la página', !!l.find(y => y[0] === '/pistas-fetch')?.[3]['sec-ch-ua']);
    const seg = `http://otra.test:${h.address().port}/sin-cifrar`;
    await va(seg);
    ok('sin cifrar no se mandan', !l.find(y => y[0] === '/sin-cifrar')?.[3]['sec-ch-ua']);
  }
  // Los detectores de robots miran si las funciones del navegador son las suyas: con el código de Ruster a la vista, lo eran.
  const aLaVista = p =>
    p.evaluate(() => {
      const n = k => Object.getOwnPropertyDescriptor(Navigator.prototype, k)?.get,
        l = {
          gpc: n('globalPrivacyControl'),
          nombre: n('userAgent'),
          close,
          prompt,
          estado: Object.getOwnPropertyDescriptor(PermissionStatus.prototype, 'state').get,
          avisos: Object.getOwnPropertyDescriptor(Notification, 'permission').get,
        };
      return Object.keys(l).filter(k => !/\[native code\]/.test(Function.prototype.toString.call(l[k])));
    });
  {
    const p = await va(S + 'snormal'),
      r = await aLaVista(p);
    ok('ningún cambio de Ruster deja su código a la vista', !r.length, r);
    ok('el aviso de privacidad sigue puesto', await p.evaluate(() => navigator.globalPrivacyControl === true));
    const c = l.find(y => y[0] === '/snormal')[3]['accept-language'],
      j = await p.evaluate(async () => {
        const w = new Worker(URL.createObjectURL(new Blob(['postMessage(navigator.languages.join())'])));
        return [navigator.languages.join(), await new Promise(s => (w.onmessage = e => s(e.data)))];
      }),
      cab = c.replace(/;q=[\d.]+/g, '');
    ok('los idiomas de la cabecera, los de la página', cab === j[0] && cab === j[1], [c, j]);
    ok('sin idiomas repetidos', new Set(j[0].split(',')).size === j[0].split(',').length, j[0]);
    const permisos = () =>
      p.evaluate(async () => {
        const r = { avisos: Notification.permission };
        for (const name of ['geolocation', 'camera', 'microphone', 'notifications'])
          r[name] = (await navigator.permissions.query({ name })).state;
        return r;
      });
    let r2 = await permisos();
    ok(
      'lo que no se ha preguntado sale por preguntar',
      r2.avisos === 'default' &&
        ['geolocation', 'camera', 'microphone', 'notifications'].every(k => r2[k] === 'prompt'),
      r2,
    );
    await R(
      (_, o) => {
        Object.assign(R.D.datos().permisos, { [o + '|geolocation']: false, [o + '|micro']: true });
      },
      S.slice(0, -1),
    );
    r2 = await permisos();
    ok('lo decidido, como se decidió', r2.geolocation === 'denied' && r2.microphone === 'granted', r2);
    ok('y lo demás, igual', r2.camera === 'prompt' && r2.avisos === 'default', r2);
  }
  // A las webs de honest-sites.js se les dice Electron, en la cabecera y en la página. Aquí, a una inventada: no depende de Google.
  const SI = `http://sincera.test:${h.address().port}/`,
    NO = `http://sincera.test.otra.test:${h.address().port}/`,
    VERDAD = / Chrome\/\S+ Electron\/\S+ Safari\//;
  await R(() => {
    R.H.SINCERAS.add('sincera.test');
  });
  const dice = async (n, dir, donde) => {
    const p = await hasta(() => donde(dir)),
      j = p && (await p.evaluate(() => navigator.userAgent)),
      c = l.find(y => y[2] + y[0] === dir)?.[1],
      verdad = dir.startsWith(SI);
    ok(
      `${n}: ${verdad ? 'Electron' : 'Chrome'}, igual en la cabecera y en la página`,
      j && c === j && !/Ruster/.test(j) && VERDAD.test(j) === verdad && /Electron/.test(j) === verdad,
      [dir, c, j],
    );
  };
  const pestana = u => a.windows().findLast(p => !p.isClosed() && p.url() === u),
    marco = u =>
      a
        .windows()
        .flatMap(p => p.frames())
        .findLast(f => f.url() === u);
  const sinceras = async (n, carga) => {
    const k = encodeURIComponent(n);
    for (const u of [SI + 'a' + k, NO + 'b' + k]) {
      await carga(u);
      await dice(n, u, pestana);
    }
    // Al saltar de una a otra no se queda puesto el nombre de la anterior.
    for (const [de, u] of [
      [S, SI + 'c' + k],
      [SI, S + 'd' + k],
    ]) {
      await carga(de + 'ir?' + u);
      await dice(n + ', redirigida', u, pestana);
    }
    const p = await hasta(() => pestana(S + 'd' + k));
    for (const u of [SI + 'e' + k, NO + 'f' + k]) {
      await p.evaluate(u => {
        document.body.append(Object.assign(document.createElement('iframe'), { src: u }));
      }, u);
      await dice(n + ', en un marco', u, marco);
    }
    // Lo mismo con lo que pide la página, no solo con la página.
    const im = S + 'i' + k;
    await p.evaluate(
      u => {
        new Image().src = u;
      },
      SI + 'ir?' + im,
    );
    const c = (await hasta(() => l.find(y => y[2] + y[0] === im)))?.[1];
    ok(n + ', imagen redirigida: Chrome', c && !/Electron/.test(c), c);
    for (const u of [SI + 'g' + k, S + 'h' + k]) {
      // Con un clic de verdad: sin él, Chromium no deja abrir ventanas.
      await p.evaluate(u => {
        document.body.innerHTML = '<button>abrir</button>';
        document.querySelector('button').onclick = () => open(u, 'x' + Math.random(), 'width=400,height=300');
      }, u);
      await p.click('button');
      await dice(n + ', emergente', u, pestana);
    }
  };
  {
    const r = await aLaVista(await va(SI + 'tnormal'));
    ok('tampoco cuando se dice Electron', !r.length, r);
  }
  await sinceras('normal', va);
  await R(() => R.cierra(...[...R.V.ventanas].slice(1)));
  await dor(400);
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
      await sinceras(n, u =>
        R((_, u) => {
          const v = [...R.V.ventanas].find(v => v.privada && !v.emergente);
          v.carga(v.actual, u);
        }, u),
      );
      await R(() => R.cierra(...[...R.V.ventanas].filter(v => v.emergente)));
      await dor(400);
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
        R.D.datos().historial.some(x => /gatos|localhost|sincera/.test(x.url) && !/:\d+\/(\wnormal)?$/.test(x.url)),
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
