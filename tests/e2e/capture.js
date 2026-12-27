// Capturar la página: lo que se ve, un trozo y entera. Cada franja de la página tiene su color, y así se ve si falta o se repite alguna.
const fs = require('fs'),
  http = require('http'),
  path = require('path');
const DPR = +process.env.SCALE || 1,
  color = i => [40 + ((i * 37) % 200), 40 + ((i * 71) % 200), 40 + ((i * 113) % 200)],
  FRANJA = 500;
const franjas = n =>
    Array.from(
      { length: n },
      (_, i) => `<div style="height:${FRANJA}px;background:rgb(${color(i)})">Franja ${i}</div>`,
    ).join(''),
  PAGINA =
    n => `<!doctype html><title>Página: larga/${n}</title><style>*{box-sizing:border-box}body{margin:0}header{position:fixed;top:0;left:0;right:0;height:40px;background:#f00}
    #obs,img{position:absolute;left:100px;width:100px;height:100px}</style><header></header>${franjas(n)}
    <img loading="lazy" src="/verde.svg" style="top:7200px"><div id="obs" style="top:9200px"></div>
    <script>new IntersectionObserver(l => l.some(x => x.isIntersecting) && (document.getElementById('obs').style.background = '#00f')).observe(document.getElementById('obs'))</script>`,
  DENTRO = `<!doctype html><title>Por dentro</title><body style="margin:0;height:100vh;overflow:hidden"><main style="height:100vh;overflow:auto">${franjas(12)}</main>`;
require('./harness')(async ({ R, ok, dor, hasta, a, panel, tam, foto, mira }) => {
  const s = http.createServer((q, r) => {
    if (q.url === '/verde.svg')
      return setTimeout(
        () =>
          r
            .writeHead(200, { 'content-type': 'image/svg+xml' })
            .end(
              '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><path fill="#0f0" d="M0 0h100v100H0z"/></svg>',
            ),
        300,
      );
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    r.end(q.url === '/dentro' ? DENTRO : PAGINA(+q.url.slice(1) || 24));
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://foto.test:${s.address().port}/`,
    v = (f, x) =>
      R(
        new Function(
          '_',
          'x',
          'const v = [...globalThis.R.V.ventanas][0], p = v.actual, wc = p.vista.webContents; return ' + f,
        ),
        x,
      ),
    js = t => v('wc.executeJavaScript(x)', t),
    va = async u => {
      await v('void v.carga(p, x)', u);
      await hasta(() => v('!p.cargando && !p.pide && wc.getURL() === x', u));
      await dor(300);
    },
    pide = async que => {
      await v('v.cierraPanel()');
      await v('v.capturar()');
      await panel.locator('.cap .op', { hasText: que }).click();
    },
    hecha = (ms = 60000) => hasta(() => v("v.abierto?.datos.paso === 'hecha' || v.abierto?.datos.paso === 'mal'"), ms),
    // Las medidas y el color de unos puntos.
    ve = (n, puntos = []) =>
      R(
        (e, [n, l]) => {
          const i = e.nativeImage.createFromBuffer([...globalThis.R.V.ventanas][0].captura.imagenes[n]),
            { width, height } = i.getSize(),
            b = i.toBitmap();
          return {
            width,
            height,
            c: l.map(([x, y]) => {
              const o = (Math.round(y) * width + Math.round(x)) * 4;
              return [b[o + 2], b[o + 1], b[o]];
            }),
          };
        },
        [n, puntos],
      ),
    igual = (x, y) => x.every((k, i) => Math.abs(k - y[i]) < 4);
  await tam(1000, 760);
  await va(U + '24');
  const z = await v('v.zona()'),
    ancho = await js('document.documentElement.clientWidth');

  await js('scrollTo(0, 1300)');
  await v('v.capturar()');
  await dor(400);
  await mira('opciones', panel);
  foto('opciones');
  await pide('Lo que se ve');
  await hecha();
  let r = await ve(0, [
    [300 * DPR, 20 * DPR],
    [300 * DPR, 100 * DPR],
  ]);
  ok('lo que se ve, a su tamaño', r.width === z.width * DPR && r.height === z.height * DPR, [r, z]);
  ok('sin nada de Ruster encima', igual(r.c[0], [255, 0, 0]) && igual(r.c[1], color(2)), r);

  // Entera.
  await pide('Página completa');
  ok('dice que está en marcha', await hasta(() => v("v.abierto?.datos.paso === 'marcha'"), 3000));
  await dor(600);
  foto('marcha');
  await hecha();
  // Si es tan larga que sale en varias, se miran seguidas.
  const comprueba = async (n, k = 1) => {
    const e = DPR * k,
      malas = [];
    let height = 0,
      width = 0;
    for (let q = 0; q < (await v('v.captura.imagenes.length')); q++) {
      const m = await ve(q),
        l = Array.from({ length: n }, (_, i) => i).filter(i => {
          const y = (i * FRANJA + 250) * e - height;
          return y >= 0 && y < m.height;
        }),
        r = await ve(
          q,
          l.map(i => [300 * e, (i * FRANJA + 250) * e - height]),
        );
      malas.push(...l.filter((x, i) => !igual(r.c[i], color(x))));
      height += m.height;
      width = m.width;
    }
    return { r: { width, height }, malas };
  };
  let c = await comprueba(24);
  ok('entera, a su tamaño', c.r.height === 24 * FRANJA * DPR && Math.abs(c.r.width - ancho * DPR) <= 16 * DPR, [
    c.r.width,
    c.r.height,
    ancho,
  ]);
  ok('cada franja en su sitio, sin repetir', !c.malas.length, c.malas);
  const rojos = await ve(
    0,
    Array.from({ length: 24 * 25 }, (_, i) => [600 * DPR, (i * 20 + 10) * DPR]),
  );
  ok(
    'la cabecera fija, una vez',
    rojos.c.filter(x => igual(x, [255, 0, 0])).length === 2,
    rojos.c.filter(x => igual(x, [255, 0, 0])).length,
  );
  r = await ve(0, [
    [150 * DPR, 7250 * DPR],
    [150 * DPR, 9250 * DPR],
  ]);
  ok('las imágenes que esperan a verse', igual(r.c[0], [0, 255, 0]) && igual(r.c[1], [0, 0, 255]), r.c);
  ok('la página queda donde estaba', (await js('scrollY')) === 1300, await js('scrollY'));
  ok('y sin nada enganchado', !(await v('wc.debugger.isAttached()')));
  await dor(300);
  await mira('hecha', panel);
  foto('hecha');

  // Copiar y guardar.
  await R(e => {
    e.clipboard.write = async l => void (globalThis.R.copiada = l.length);
    e.clipboard.writeImage = i => void (globalThis.R.copiada = i.getSize());
  });
  await panel.locator('button', { hasText: 'Copiar' }).click();
  ok('se copia', await hasta(() => R(() => !!R.copiada)), await R(() => R.copiada));
  ok('y se suelta de la memoria', await v('!v.captura && !v.abierto?.datos.foto'));
  const dir = fs.mkdtempSync(path.join(process.env.HOME, 'cap-'));
  await R((e, d) => {
    e.dialog.showSaveDialog = async (_, o) => ((globalThis.R.propuesta = o.defaultPath), { filePath: d + '/a.png' });
  }, dir);
  await pide('Página completa');
  await hecha();
  await panel.locator('button', { hasText: 'Guardar' }).click();
  ok('se guarda', await hasta(() => fs.existsSync(dir + '/a.png') && fs.statSync(dir + '/a.png').size > 1000));
  ok('con el título de nombre', /Página +larga 24\.png$/.test(await R(() => R.propuesta)), await R(() => R.propuesta));

  // Con zoom.
  await v('wc.setZoomFactor(1.5)');
  await dor(500);
  await pide('Página completa');
  await hecha();
  c = await comprueba(24, 1.5);
  ok('con zoom, a su tamaño y en su sitio', Math.abs(c.r.height - 24 * FRANJA * 1.5 * DPR) <= 2 && !c.malas.length, [
    c.r.width,
    c.r.height,
    c.malas,
  ]);
  await v('wc.setZoomFactor(1)');

  // Un trozo.
  await js('scrollTo(0, 1500)');
  await dor(200);
  await pide('Elegir un trozo');
  const capa = await hasta(() => a.windows().find(p => !p.isClosed() && /capture-area/.test(p.url())), 5000);
  await capa.waitForLoadState();
  await dor(400);
  await capa.mouse.move(200, 100);
  await capa.mouse.down();
  await capa.mouse.move(420, 260, { steps: 4 });
  await dor(150);
  foto('trozo');
  await capa.mouse.up();
  await hecha(8000);
  r = await ve(0, [[50 * DPR, 50 * DPR]]);
  ok('un trozo, con lo marcado', r.width === 220 * DPR && r.height === 160 * DPR && igual(r.c[0], color(3)), r);
  ok('y la capa se quita', await v('!v.recorte'));
  await pide('Elegir un trozo');
  await dor(700);
  await v("v.recorte.vista.webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' })");
  ok('Esc la quita', await hasta(() => v('!v.recorte && !v.abierto')));

  // Dejarla a medias.
  await va(U + '60');
  await pide('Página completa');
  await dor(500);
  await panel.locator('button', { hasText: 'Cancelar' }).click();
  await dor(2500);
  ok('se cancela, y todo queda como estaba', await v('!v.captura && !v.abierto && !wc.debugger.isAttached()'));
  ok('también la página', (await js('scrollY')) === 0);

  // Larguísima.
  await va(U + (DPR > 1 ? 40 : 80));
  await pide('Página completa');
  await hecha(90000);
  const n = await v('v.captura.imagenes.length');
  ok('una larguísima sale en varias', n === 2 && /en 2 imágenes/.test(await panel.locator('.cap').innerText()), [
    n,
    await panel.locator('.cap').innerText(),
  ]);
  r = [await ve(0), await ve(1)];
  ok('que suman toda la página', r[0].height + r[1].height === (DPR > 1 ? 40 : 80) * FRANJA * DPR, r);
  r = await ve(1, [[300 * DPR, r[1].height - 250 * DPR]]);
  ok('y acaba por el final', igual(r.c[0], color(DPR > 1 ? 39 : 79)), r);
  await panel.locator('button', { hasText: 'Guardarlas' }).click();
  ok(
    'y se guardan las dos',
    await hasta(() => ['a 1.png', 'a 2.png'].every(f => fs.existsSync(path.join(dir, f)))),
    fs.readdirSync(dir),
  );
  // Con un tope: se dice.
  await R(() => {
    process.mainModule.require(process.env.APP + '/capture/full-page.js').mandos.IMAGENES = 1;
  });
  await pide('Página completa');
  await hecha(90000);
  ok(
    'si no cabe entera, lo dice',
    /no está entera/.test(await panel.locator('.cap').innerText()),
    await panel.locator('.cap').innerText(),
  );
  foto('no-cabe');
  await va(U + 'dentro');
  await pide('Página completa');
  await hecha();
  ok('si se desplaza por dentro, también', /por dentro/.test(await panel.locator('.cap').innerText()));

  // Con las herramientas abiertas y desde el teclado.
  await va(U + '24');
  await v('v.cierraPanel()');
  await v("void wc.openDevTools({ mode: 'detach' })");
  await dor(1500);
  await v(
    "(wc.focus(), ['keyDown', 'keyUp'].forEach(type => wc.sendInputEvent({ type, keyCode: 'S', modifiers: ['control', 'shift'] })))",
  );
  ok('con el teclado', await hasta(() => v("v.abierto?.tipo === 'captura'")));
  await panel.locator('.cap .op', { hasText: 'Página completa' }).click();
  await hecha();
  c = await comprueba(24);
  ok('con las herramientas abiertas', c.r.height === 24 * FRANJA * DPR && !c.malas.length, c.malas);
  await v('wc.closeDevTools()');
  s.closeAllConnections();
  s.close();
});
