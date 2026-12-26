const { _electron } = require('playwright-core'),
  http = require('http'),
  fs = require('fs'),
  cp = require('child_process'),
  // En un equipo lento se espera más: SLOW=2, el doble.
  LENTO = +process.env.SLOW || 1,
  dor = ms => new Promise(r => setTimeout(r, ms * LENTO));
/// El motor de Windows 7 no le da a Playwright el módulo de Electron, y sin proceso gráfico aparte no abre.
const VIEJO = !!process.env.LEGACY_ENGINE,
  LINUX = process.platform === 'linux',
  TEMA = process.env.THEME || 'light',
  F = `${__dirname}/../screenshots/${process.env.TEST_NAME}`;
fs.rmSync(F, { recursive: true, force: true });
fs.mkdirSync(F, { recursive: true });
const PAG = {
  '/': '<title>Prueba</title><h1>Hola</h1><a id=otra href=/dos>dos</a> <a id=pop href=# onclick="open(\'/dos\',\'x\',\'width=500,height=400\');return false">emergente</a> <a id=pes href=/dos target=_blank>pestaña</a> <a id=baja href=/archivo.zip>bajar</a> <a id=lenta href=/lenta.bin>lenta</a> <video id=vid></video><div id=full style="background:#cde;height:60px" onclick="this.requestFullscreen()">pantalla</div>',
  '/dos': '<title>Dos</title><h1>Página dos</h1>',
  '/icono': '<title>Icono</title><link rel=icon href=/foto.svg><h1>Con icono</h1>',
  '/icono2': '<title>Icono 2</title><link rel=icon href=/foto.svg><h1>Con el mismo icono</h1>',
  '/entrar':
    '<title>Entrar</title><form action=/dos><input name=u id=u autocomplete=username><input name=p id=p type=password><button id=b>Entrar</button></form>',
  '/salir':
    '<title>Salir</title><body onclick="1"><script>onbeforeunload=e=>{e.preventDefault();return "x"}</script>dejar',
};
const web = () =>
  new Promise(s => {
    const h = http
      .createServer((q, r) => {
        const u = q.url.split('?')[0];
        if (u === '/clave' && !q.headers.authorization) {
          r.writeHead(401, { 'www-authenticate': 'Basic realm="zona"' });
          return r.end('no');
        }
        if (u === '/archivo.zip') {
          r.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': 'attachment' });
          return r.end(Buffer.alloc(5000));
        }
        if (u === '/lenta.bin') {
          r.writeHead(200, {
            'content-type': 'application/octet-stream',
            'content-disposition': 'attachment',
            'content-length': 9e6,
          });
          r.write(Buffer.alloc(1e6));
          return;
        }
        // Llega la página, pero tarda en acabar.
        if (u === '/lentita') {
          r.writeHead(200, { 'content-type': 'text/html' });
          r.write('<title>Lentita</title><h1>Poco a poco</h1>' + ' '.repeat(2000));
          return setTimeout(() => r.end(), 2500);
        }
        if (u === '/corta') return q.socket.destroy();
        if (u === '/doc.pdf') {
          r.writeHead(200, { 'content-type': 'application/pdf' });
          return r.end(
            '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>',
          );
        }
        if (u === '/foto.svg') {
          r.writeHead(200, { 'content-type': 'image/svg+xml' });
          return r.end(
            '<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50"><rect width="50" height="50" fill="red"/></svg>',
          );
        }
        r.writeHead(PAG[u] || u === '/clave' ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
        r.end(
          '<!doctype html><meta name=color-scheme content="light dark">' +
            (PAG[u] || (u === '/clave' ? 'dentro' : 'nada')),
        );
      })
      .listen(0, '127.0.0.1', () => s([h, h.address().port]));
  });
/// Lo que se le mira a cada vista: que haya algo, que no se salga a lo ancho y que no corte textos sin querer.
const MIRA = () => {
  const d = document.documentElement,
    m = [],
    ve = e => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
    };
  if (!document.body || (document.body.innerText.trim().length < 3 && !document.querySelector('svg,img,input')))
    m.push('vacía');
  if (d.scrollWidth > d.clientWidth + 1) m.push(`se sale a lo ancho ${d.scrollWidth}>${d.clientWidth}`);
  if (getComputedStyle(d).overflowY === 'hidden' && d.scrollHeight > d.clientHeight + 1)
    m.push(`se corta por abajo ${d.scrollHeight}>${d.clientHeight}`);
  for (const e of document.querySelectorAll('button,label,h1,h2,.men span,.largo,option'))
    if (ve(e) && e.scrollWidth > e.clientWidth + 1 && e.clientWidth && !e.closest('#pestanas'))
      m.push('cortado «' + e.textContent.trim().slice(0, 40) + '»');
  for (const e of document.querySelectorAll('button,input,select'))
    if (
      ve(e) &&
      !(
        e.textContent.trim() ||
        e.title ||
        e.ariaLabel ||
        e.placeholder ||
        e.labels?.length ||
        e.closest('.f')?.innerText
      )
    )
      m.push('sin nombre ' + e.outerHTML.slice(0, 70));
  return m;
};
module.exports = async cuerpo => {
  let mal = 0,
    bien = 0;
  const ok = (n, c, x = '') => {
    c ? bien++ : mal++;
    if (process.env.VERBOSE) console.log('·', n, !!c);
    if (!c) console.log('MAL', n, typeof x === 'string' ? x : JSON.stringify(x));
  };
  const [h, puerto] = await web(),
    U = `http://localhost:${puerto}`;
  const a = await _electron.launch({
    executablePath: process.env.ELECTRON,
    args: [
      ...(LINUX ? ['--ozone-platform=x11', VIEJO ? '--in-process-gpu' : '--disable-gpu'] : ['--use-mock-keychain']),
      '--use-fake-device-for-media-stream',
      __dirname + '/launch.js',
    ],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: undefined },
    timeout: 20000,
    colorScheme: null, // Que no imponga el suyo: manda el de Ruster.
  });
  a.process().on('exit', (c, s) => console.log('· sale', c, s));
  // Si se cae el motor, lo que dijo antes de caerse. Se cambia el «:» para que no lo quite el filtro de errores normales.
  a.process().stderr.on('data', b => {
    for (const l of String(b).split('\n'))
      if (/FATAL|Check failed|Received signal/.test(l))
        console.log('· motor', l.slice(0, 600).replaceAll('ERROR:', 'ERROR '));
  });
  if (process.env.VERBOSE)
    a.process().stderr.on('data', b => {
      if (!/dbus|portal|DevTools|ebugger/.test(b)) console.log('· err', String(b).slice(0, 500));
    });
  const R = (f, x) =>
      !VIEJO || typeof f === 'string'
        ? a.evaluate(f, x)
        : a.evaluate(
            (_, [s, x]) => (0, eval)('(' + s + ')')(process.mainModule.require('electron'), x),
            [String(f), x],
          ),
    hasta = async (f, ms = 6000) => {
      const t = Date.now();
      let r;
      do {
        try {
          r = await f();
          if (r) return r;
        } catch {}
        await dor(80);
      } while (Date.now() - t < ms * LENTO);
      return r;
    };
  const pag = (q, ms) =>
    hasta(
      () =>
        a.windows().findLast(p => !p.isClosed() && (typeof q === 'string' ? p.url().startsWith(q) : q.test(p.url()))),
      ms,
    );
  await R(({ nativeTheme }, t) => {
    nativeTheme.themeSource = t;
  }, TEMA);
  const barra = await pag(/toolbar\.html/),
    panel = await pag(/panel\.html/);
  await pag('ruster://inicio');
  await dor(800);
  ok('tema puesto', await barra.evaluate(t => matchMedia('(prefers-color-scheme: ' + t + ')').matches, TEMA));
  const tam = (w, h) =>
    R(
      (_, [w, h]) => {
        const v = [...R.V.ventanas][0];
        v.w.setBounds({ x: 5, y: 5, width: w, height: h });
      },
      [w, h],
    ).then(() => dor(350));
  const foto = n => LINUX && cp.spawnSync('import', ['-window', 'root', `${F}/${n}.png`]);
  const mira = async (n, p) => {
    const m = await p.evaluate(MIRA).catch(e => ['no responde: ' + e.message.slice(0, 120)]);
    ok('vista ' + n, !m.length, m.join(' · '));
  };
  const caja = async n => {
    const b = await R(() => {
      const v = [...R.V.ventanas][0],
        b = v.panel.getBounds(),
        [w, h] = v.w.getContentSize();
      return { b, w, h, ve: v.panel.getVisible(), t: v.enPanel?.tipo };
    });
    ok(
      'panel dentro ' + n,
      b.ve && b.b.x >= 0 && b.b.y >= 0 && b.b.x + b.b.width <= b.w && b.b.y + b.b.height <= b.h,
      b,
    );
    return b;
  };
  const va = async u => {
    await R((_, u) => {
      const v = [...R.V.ventanas][0];
      v.carga(v.actual, u);
    }, u);
    return hasta(() => a.windows().findLast(p => !p.isClosed() && p.url() === u), 5000);
  };
  const TAMS = [
    [1360, 900],
    [900, 640],
    [560, 460],
  ];
  try {
    await cuerpo({ a, R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, caja, va, U, TAMS, TEMA });
  } catch (e) {
    mal++;
    console.log('MAL excepción', String(e.stack).slice(0, 700));
  }
  const f = await R(() => ({ c: R.consola, k: R.caidas })).catch(() => ({ c: ['no se pudo leer'], k: [] }));
  ok('sin errores de consola', !f.c.length, [...new Set(f.c)].slice(0, 6));
  ok('sin caídas', !f.k.length, f.k.slice(0, 4));
  console.log(mal ? 'MAL' : 'OK', process.env.TEST_NAME, bien, 'bien,', mal, 'mal');
  h.closeAllConnections();
  h.close();
  await Promise.race([R(({ app }) => app.exit(0)).catch(() => {}), dor(2000)]);
  process.exit(0);
};
