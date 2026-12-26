require('./harness')(async ({ a, R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, va, U, TAMS }) => {
  // El detector de webs rotas abre a escondidas la misma dirección, y según el momento se cogería esa página en vez de la buena.
  await R(() => {
    process.mainModule.require(process.env.APP + '/shield/broken-site.js').mandos.quieta = 1e9;
  });
  const nv = () => R(() => R.V.ventanas.size),
    cierraUlt = async () => {
      await R(() => {
        if (R.V.ventanas.size > 1) return R.cierra([...R.V.ventanas].at(-1));
      });
      await dor(300);
    };
  // Con las pestañas a la izquierda (side-windows) van en vertical: dónde queda cada cosa lo mira side-tabs.
  const LADO = !!process.env.TABS;
  // Los botones de la ventana, a la altura de las pestañas y sin pegarse a la primera.
  const m = await barra.evaluate(() => {
    const c = e => document.querySelector(e).getBoundingClientRect(),
      verde = c('#semaforo button:nth-child(3)'),
      titulo = c('.p span'),
      medio = r => r.top + r.height / 2;
    return { hueco: c('.p').left - verde.right, desvio: medio(verde) - medio(titulo) };
  });
  ok('botones separados de la primera pestaña', LADO || m.hueco === 16, m);
  ok('botones a la altura de las pestañas', LADO || Math.abs(m.desvio) <= 0.5, m);
  // El icono de la pestaña. Chromium solo avisa cuando cambia: si es el mismo, hay que conservarlo.
  const icono = () =>
      barra.evaluate(() => {
        const i = document.querySelector('.p.si img');
        return i.style.display !== 'none' && i.naturalWidth > 0;
      }),
    parada = () => hasta(() => R(() => ![...R.V.ventanas][0].actual.cargando)),
    recarga = async todo => {
      await R((_, t) => [...R.V.ventanas][0].recarga(t), todo);
      await dor(400);
      await parada();
      await dor(300);
    };
  await va(U + '/icono');
  ok('sale el icono', await hasta(icono));
  const titulo = () => barra.evaluate(() => document.querySelector('.p.si span').textContent);
  await recarga(false);
  ok('sigue al recargar', await icono());
  ok('y el título también', (await titulo()) === 'Icono', await titulo());
  await recarga(true);
  ok('y al recargar sin caché', (await icono()) && (await titulo()) === 'Icono', await titulo());
  await va(U + '/icono2');
  await parada();
  await dor(300);
  ok('y en otra página de la misma web', (await icono()) && (await titulo()) === 'Icono 2', await titulo());
  await va(U + '/dos');
  ok('en una sin icono, se quita', await hasta(async () => !(await icono())));
  await va(U + '/icono');
  ok('y vuelve', await hasta(icono));
  const L = U.replace('localhost', 'lenta.test') + '/lentita';
  await R((_, u) => {
    const v = [...R.V.ventanas][0];
    v.carga(v.actual, u);
  }, L);
  await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, L));
  ok('el de una web no se queda en otra', (await R(() => [...R.V.ventanas][0].actual.icono)) === '');
  await va(U + '/icono');
  await hasta(icono);
  await va('ruster://ajustes/');
  await dor(500);
  ok('el de una web no se queda en Ajustes', !(await icono()));
  await va(U + '/icono');
  ok('y al volver a la web, sale', await hasta(icono));
  // Las páginas de error.
  for (const c of ['-106', '-105', '-118', '-102', '-201', '-324', 'caida']) {
    const p = await va(`ruster://error/?c=${c}&t=ERR&u=${encodeURIComponent('https://una-web-de-pruebas.test/ruta')}`);
    await dor(250);
    ok('error ' + c, p && (await p.textContent('h1')).length > 8);
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira(`error ${c} ${w}`, p);
    }
    if (c === '-201') {
      ok('ofrece entrar', await p.isVisible('#s'));
      foto('error-certificado');
    }
  }
  await tam(1200, 860);
  for (const [n, u, t] of [
    ['no existe', 'http://nohay.invalid/', /No se encuentra/],
    ['rechaza', 'http://localhost:1/', /rechazado|No se puede/],
    ['corta', U + '/corta', /No se puede/],
  ]) {
    await R((_, u) => {
      const v = [...R.V.ventanas][0];
      v.carga(v.actual, u);
    }, u);
    const p = await hasta(async () => {
      const p = await pag('ruster://error', 300);
      return p && t.test(await p.textContent('h1')) && p;
    });
    ok('error real: ' + n, p);
  }
  console.log('· errores hechos');
  await va(U + '/');
  await dor(300);
  await R(() => [...R.V.ventanas][0].wc.forcefullyCrashRenderer());
  ok('proceso caído enseña su página', await hasta(() => R(() => /c=caida/.test([...R.V.ventanas][0].wc.getURL()))));
  await dor(500);
  await R(() => {
    R.caidas = R.caidas.filter(x => !/^proceso (crashed|killed)/.test(x));
    [...R.V.ventanas][0].recarga();
  });
  ok('y se recupera', await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u, U + '/')));
  await R((_, u) => {
    const v = [...R.V.ventanas][0],
      a = v.actual;
    v.nueva(u);
    v.cierra(a);
  }, U + '/');
  await dor(900);
  // Pestañas y ventanas.
  let w = await pag(U + '/');
  await w.click('#pes');
  ok('enlace a pestaña nueva', await hasta(() => R(() => [...R.V.ventanas][0].pestanas.length === 2)));
  await barra.click('#nueva');
  ok('botón de pestaña', await hasta(() => R(() => [...R.V.ventanas][0].pestanas.length === 3)));
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.elige(v.pestanas[0]);
    for (const p of v.pestanas.slice(1)) v.cierra(p);
  });
  await dor(400);
  w = await pag(U + '/');
  await w.click('#pop');
  ok('ventana emergente', await hasta(async () => (await nv()) === 2));
  await dor(500);
  foto('emergente');
  const be = await pag(/toolbar\.html#.*emergente/);
  ok('barra de la emergente', be);
  if (be) await mira('emergente', be);
  await cierraUlt();
  await R(() => {
    R.V.privada();
  });
  ok('ventana privada', await hasta(async () => (await nv()) === 2));
  const bp = await pag(/toolbar\.html#.*privada/);
  await dor(500);
  if (bp) {
    await mira('privada', bp);
    ok('rótulo de privada', /Privada/.test(await bp.innerText('#privada')));
  }
  foto('privada');
  await cierraUlt();
  for (const [w0, h0] of TAMS) {
    await tam(w0, h0);
    await mira('barra ' + w0, barra);
  }
  await R(() => {
    for (let i = 0; i < 25; i++) [...R.V.ventanas][0].nueva('ruster://historial/', { delante: false });
  });
  await dor(900);
  for (const [w0, h0] of TAMS) {
    await tam(w0, h0);
    await mira('25 pestañas ' + w0, barra);
    foto('25-pestanas-' + w0);
    const z = await barra.evaluate(() => {
      const q = s => document.querySelector(s).getBoundingClientRect(),
        t = document.getElementById('pestanas'),
        n = q('#nueva');
      t.scrollLeft = t.scrollTop = 9999;
      const u = t.lastChild.getBoundingClientRect();
      return {
        mas: n.right <= innerWidth && document.elementFromPoint(n.x + 14, n.y + 14).closest('#nueva') !== null,
        ultima: u.right <= n.left + 6 || u.bottom <= n.top + 6,
      };
    });
    ok('25 pestañas: botón + y última ' + w0, z.mas && z.ultima, z);
  }
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.elige(v.pestanas[20]);
  });
  await dor(500);
  ok(
    'la activa se ve',
    await barra.evaluate(() => {
      const r = document.querySelector('.p.si').getBoundingClientRect(),
        t = document.getElementById('pestanas').getBoundingClientRect();
      return r.left >= t.left - 1 && r.right <= t.right + 1;
    }),
  );
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.elige(v.pestanas[0]);
    for (const p of v.pestanas.slice(1)) v.cierra(p);
  });
  // Si no, en un equipo lento se cogería una de las que aún se están cerrando.
  await hasta(() => a.windows().filter(p => !p.isClosed() && p.url().startsWith(U)).length <= 1);
  await dor(400);
  await tam(1200, 860);
  w = await va(U + '/');
  await dor(300);
  await w.click('#full');
  ok('pantalla completa de una web', await hasta(() => R(() => [...R.V.ventanas][0].completa)));
  await dor(700);
  const fe = await w.evaluate(() => document.fullscreenElement?.id || 'ninguno'),
    fc = await R(() => {
      const v = [...R.V.ventanas][0];
      return [v.completa, v.w.isFullScreen()];
    });
  ok('sigue en pantalla completa', fe === 'full' && fc[0], fe + ' ' + fc);
  await w.evaluate(() => document.fullscreenElement && document.exitFullscreen());
  ok('y sale', await hasta(() => R(() => ![...R.V.ventanas][0].completa)));
  await R(() => [...R.V.ventanas][0].panelClaude());
  ok('panel de Claude abre', await hasta(() => R(() => !![...R.V.ventanas][0].claude)));
  await dor(300);
  ok(
    'panel de Claude dentro',
    await R(() => {
      const v = [...R.V.ventanas][0],
        b = v.claude.getBounds(),
        [w, h] = v.w.getContentSize();
      return b.x + b.width <= w && b.y + b.height <= h;
    }),
  );
  await R(() => [...R.V.ventanas][0].panelClaude());
  ok('y se cierra', await hasta(() => R(() => ![...R.V.ventanas][0].claude)));
  await R(() => [...R.V.ventanas][0].herramientas());
  ok('herramientas de desarrollador', await hasta(() => R(() => [...R.V.ventanas][0].wc.isDevToolsOpened())));
  await R(() => [...R.V.ventanas][0].herramientas());
  ok('y se cierran', await hasta(() => R(() => ![...R.V.ventanas][0].wc.isDevToolsOpened())));
  for (const [n, u] of [
    ['código fuente', 'view-source:' + U + '/'],
    ['PDF', U + '/doc.pdf'],
    ['imagen', U + '/foto.svg'],
    ['no encontrada', U + '/nada404'],
  ]) {
    await R((_, u) => {
      const v = [...R.V.ventanas][0];
      v.nueva(u);
    }, u);
    ok(
      'abre ' + n,
      await hasta(() => R((_, u) => [...R.V.ventanas][0].wc.getURL() === u && ![...R.V.ventanas][0].wc.isLoading(), u)),
    );
    await dor(300);
    foto('ver-' + n.replace(/ /g, '-'));
  }
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.elige(v.pestanas[0]);
    for (const p of v.pestanas.slice(1)) v.cierra(p);
  });
  await dor(300);
  // Tor sin red: la ventana existe, lo dice y no sale por otro sitio.
  await R(({ session }) => {
    session.defaultSession.fetch = async () => {
      throw Error('sin red');
    };
    R.V.conTor();
  });
  ok('ventana con Tor', await hasta(async () => (await nv()) === 2));
  await dor(900);
  const bt = await pag(/toolbar\.html#.*tor/);
  ok('barra de Tor', bt);
  if (bt) await mira('tor', bt);
  foto('tor');
  await cierraUlt();
});
