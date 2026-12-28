// El modo lectura: sacar el artículo, enseñarlo sin nada de la web y volver. Y una web que intenta colarse por ahí.
const http = require('http'),
  fs = require('fs');
const PARRAFO = n =>
  `<p>Párrafo ${n}. Este es un texto de prueba con bastantes palabras, comas y puntos, para que se note que es un artículo de verdad. Sigue un poco más, por si acaso, y acaba aquí.</p>`;
const FOTO = c =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="240"><rect width="640" height="240" fill="${c}"/></svg>`;
const ARTICULO = `<title>La noticia del día - Diario</title><html lang="es"><meta name=author content="Ana Pérez"><style>body{background:#fde}</style>
  <nav class=menu><a href=/>Portada</a> MENU DEL DIARIO</nav><article><h1>La noticia del día</h1>${[1, 2, 3].map(PARRAFO).join('')}
  <figure><img src="/foto.svg?n=1" alt="Un paisaje" width=640 height=240><figcaption>El pie de foto</figcaption></figure>
  <h2>Los datos</h2><table><tr><th>Año</th><th>Casos</th></tr><tr><td>2025</td><td>10</td></tr><tr><td>2026</td><td>20</td></tr></table>
  <blockquote>Una cita que alguien dijo.</blockquote>${[4, 5, 6, 7, 8, 9, 10, 11, 12].map(PARRAFO).join('')}<p><a id=dentro href="/otra">Otra noticia</a> de este mismo diario, que también tiene unas cuantas palabras.</p></article>
  <aside class=sidebar>PUBLICIDAD LATERAL</aside><div style="height:1500px"></div>`;
const MALA = `<title>Mala</title><article><h1>Mala</h1>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(PARRAFO).join('')}
  <p onclick="location.protocol == 'ruster:' && (document.title = 'DENTRO')">Texto con trampa y bastantes palabras para quedarse. <img src="/nohay.png" onerror="location.protocol == 'ruster:' && (document.title = 'DENTRO')" alt="rota">
  <a id=js href="javascript:void(document.title='DENTRO')">enlace malo</a> <a id=aj href="ruster://ajustes/">ajustes</a></p>
  <p>Otro párrafo para que siga siendo un artículo, con comas, y más comas. <img src="http://192.168.77.77/reinicia" alt="router"></p>
  <iframe src="https://www.youtube.com/embed/abc"></iframe><svg onload="location.protocol == 'ruster:' && (document.title = 'DENTRO')"><script>location.protocol == 'ruster:' && (document.title = 'DENTRO')</script></svg>
  <form action="/roba"><input name=clave><button>Entra</button></form><script>document.title='Mala'</script>
  <style>body{display:none!important}</style><p style="position:fixed;inset:0">Encima de todo, con unas cuantas palabras para que no se quite, y comas, claro.</p></article>
  <script>
    // Intenta cambiar lo que usa quien lo saca.
    Array.prototype.push = () => { location.protocol == 'ruster:' && (document.title = 'DENTRO') };
    Document.prototype.cloneNode = () => { location.protocol == 'ruster:' && (document.title = 'DENTRO') };
    window.Readability = function () { location.protocol == 'ruster:' && (document.title = 'DENTRO') };
    window.ruster = { lectura: () => { location.protocol == 'ruster:' && (document.title = 'DENTRO') } };
  </script>`;
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, tam, foto, mira, pag }) => {
  const pedidas = [];
  const s = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://x');
    pedidas.push(q.url);
    if (u.pathname === '/foto.svg')
      return r.writeHead(200, { 'content-type': 'image/svg+xml' }).end(FOTO(u.searchParams.get('n') ? '#7aa' : '#a77'));
    if (u.pathname === '/nohay.png') return r.writeHead(404).end();
    const t = {
      '/noticia': ARTICULO,
      '/otra': ARTICULO.replaceAll('La noticia del día', 'Otra noticia'),
      '/mala': MALA,
    };
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    r.end('<!doctype html>' + (t[u.pathname] || '<title>Corta</title><h1>Una página corta</h1><p>Sin artículo.</p>'));
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://diario.test:${s.address().port}`,
    v = (f, x) =>
      R(
        new Function(
          '_',
          'x',
          'const v = [...globalThis.R.V.ventanas].at(-1), p = v.actual, wc = p.vista.webContents; return ' + f,
        ),
        x,
      ),
    va = async u => {
      await v('void v.carga(p, x)', u);
      await hasta(() => v('!p.cargando && !p.pide && wc.getURL() === x', u));
      await dor(500);
    },
    js = t => v('wc.executeJavaScript(x)', t),
    real = () => v('wc.getURL()'),
    dentro = si => hasta(async () => /^ruster:..lectura/.test(await real()) === si && (await v('!p.cargando'))),
    boton = () => barra.evaluate(() => (b => [!b.hidden, b.className, b.title])(document.getElementById('lectura'))),
    pulsa = () => barra.locator('#lectura').click(),
    texto = () => js('document.body.innerText');
  await tam(1200, 860);

  await va(U + '/corta');
  ok('sin artículo no hay botón', !(await boton())[0]);
  const tecla = () =>
    v(
      "(wc.focus(), ['keyDown', 'keyUp'].forEach(type => wc.sendInputEvent({ type, keyCode: 'R', modifiers: ['alt'] })))",
    );
  await tecla();
  ok('y si se pide, lo dice', await hasta(() => v('/no hay un artículo/.test(v.abierto?.datos?.texto)')));
  await v('void v.cierraPanel()');
  await va(U + '/noticia');
  ok('con artículo sale el botón', await hasta(async () => (await boton())[0]), await boton());
  foto('boton');
  await js('scrollTo(0, 700)');
  await dor(200);
  await pulsa();
  ok('se abre en la misma pestaña', await dentro(true), await real());
  await hasta(async () => (await texto()).includes('Párrafo 12'));
  const t = await texto();
  ok('está el artículo', /Párrafo 1\./.test(t) && /Párrafo 12\./.test(t) && /Una cita/.test(t), t.slice(0, 200));
  ok('y nada más', !/MENU DEL DIARIO|PUBLICIDAD/.test(t), t);
  ok(
    'título, autor, web y tiempo',
    /diario\.test/.test(t) && /Ana Pérez · \d+ min de lectura/.test(t),
    t.slice(0, 200),
  );
  ok(
    'un solo título, sin el nombre de la web detrás',
    (await js("[...document.querySelectorAll('h1')].map(h => h.textContent).join('|')")) === 'La noticia del día',
  );
  ok('la tabla', (await js("document.querySelectorAll('#cuerpo td').length")) === 4);
  ok('la imagen', await hasta(() => js("document.querySelector('#cuerpo img')?.naturalWidth === 640")));
  ok('la barra enseña la web', (await barra.locator('#u').inputValue()) === U + '/noticia');
  ok('y el botón, marcado', /si/.test((await boton())[1]) && /Volver/.test((await boton())[2]), await boton());
  ok('el título de la pestaña es el de la web', /La noticia del día - Diario/.test(await v('v.w.getTitle()')));
  ok('no tiene los ajustes', (await js('typeof ruster.di + Object.keys(ruster)')) === 'undefinedlectura');
  ok(
    'ni contestan aunque los pida',
    await v(`(async () => {
      const f = process.mainModule.require('electron').ipcMain._invokeHandlers?.get('pagina');
      return !!f && [(await f({ sender: wc, senderFrame: wc.mainFrame }, 'ajustes'))].every(x => x === undefined);
    })()`).catch(e => e.message),
  );
  ok('no se apunta en el historial', await v("!JSON.stringify(R.D.datos().historial).includes('lectura')"));
  ok(
    'la sesión guarda la web',
    await hasta(() =>
      v(
        "JSON.stringify(R.D.datos().sesion).includes('/noticia') && !JSON.stringify(R.D.datos().sesion).includes('lectura')",
      ),
    ),
  );
  let p = await pag('ruster://lectura');
  await mira('lectura', p);
  foto('lectura');

  // La letra.
  await p.click('[title="Letra y colores"]');
  await dor(150);
  foto('letra');
  await mira('letra', p);
  const antes = await js('getComputedStyle(articulo).fontSize');
  for (const b of ['A+', 'Sin remates', 'Ancho', 'Sepia']) await p.click(`#vista button:has-text("${b}") >> nth=0`);
  await dor(200);
  foto('sepia');
  ok('cambia el tamaño', parseFloat(await js('getComputedStyle(articulo).fontSize')) === parseFloat(antes) + 1);
  ok(
    'y se recuerda',
    (await v('JSON.stringify(R.D.datos().lectura)')) === '{"letra":"sans","ancho":"ancho","tema":"sepia","tamano":20}',
    await v('R.D.datos().lectura'),
  );
  await p.click('#vista button:has-text("Oscuro")');
  await p.keyboard.press('Escape');
  await dor(150);
  foto('oscuro');
  await tam(560, 460);
  await mira('estrecha', p);
  foto('estrecha');
  await tam(1200, 860);

  // Imprimir y guardar como PDF.
  const pdf = await v("wc.printToPDF({ printBackground: true }).then(b => b.toString('base64'))");
  fs.writeFileSync(`${__dirname}/../screenshots/${process.env.TEST_NAME}/articulo.pdf`, Buffer.from(pdf, 'base64'));
  ok('hay PDF', pdf.length > 5000);

  // Volver.
  await pulsa();
  ok('el mismo botón vuelve', (await dentro(false)) && (await real()) === U + '/noticia', await real());
  ok('por donde iba', await hasta(async () => Math.abs((await js('scrollY')) - 700) < 60), await js('scrollY'));
  await v('void wc.navigationHistory.goForward()');
  ok(
    'adelante, otra vez el artículo',
    (await dentro(true)) && (await hasta(async () => (await texto()).includes('Párrafo 12'))),
  );
  await v('void v.atras()');
  ok('y atrás vuelve', await dentro(false));
  await hasta(async () => (await boton())[0]);
  await pulsa();
  await dentro(true);
  await v('void v.recarga()');
  ok('al recargar se abre la original', (await dentro(false)) && (await real()) === U + '/noticia');
  await va('ruster://lectura/?u=' + encodeURIComponent(U + '/otra')).catch(() => 0);
  ok('escrita a mano va a la web', await hasta(async () => (await real()) === U + '/otra'), await real());
  await va('ruster://lectura/?u=' + encodeURIComponent('ruster://ajustes/'));
  ok('y no lleva a otra página de Ruster', !/ajustes.$/.test(await real()) && !(await texto()).trim(), await real());
  await va(U + '/noticia');
  await hasta(async () => (await boton())[0]);
  await pulsa();
  await dentro(true);
  p = await pag('ruster://lectura');
  await p.click('#cuerpo a:has-text("Otra noticia")');
  ok('un enlace sigue por la web', await hasta(async () => (await real()) === U + '/otra'), await real());

  // El escudo también mira las imágenes.
  const mirado = await v(`(() => {
    const E = process.mainModule.require(process.env.APP + '/shield/shield.js');
    return [E.decide('https://www.googletagmanager.com/gtag/js?id=1', 'https://diario.test/x', 'script'),
      process.mainModule.require(process.env.APP + '/shield/request-page.js').paginaDe('ruster://lectura/?u=https%3A%2F%2Fdiario.test%2Fx', null, '')];
  })()`);
  ok('las imágenes son de su web para el escudo', !!mirado[0] && mirado[1] === 'https://diario.test/x', mirado);

  // Una web que quiere entrar por aquí.
  await va(U + '/mala');
  ok('la mala parece un artículo', await hasta(async () => (await boton())[0]));
  await pulsa();
  await dentro(true);
  await hasta(async () => (await texto()).includes('Párrafo 3'));
  await dor(600);
  p = await pag('ruster://lectura');
  foto('mala');
  const html = await js("document.getElementById('articulo').outerHTML");
  ok(
    'ni guiones ni manejadores',
    !/<script|onclick|onerror|onload|javascript:|<form|<input|<iframe|<svg|<style|style=/i.test(html),
    html,
  );
  ok('ni enlaces a Ruster', !/ruster:/.test(html));
  ok('ni nada del router', !/192\.168/.test(html));
  ok('el vídeo, en un enlace', /Vídeo en youtube\.com/.test(html), html.slice(-600));
  for (const t of ['Texto con trampa', 'enlace malo']) await p.click(`text=${t}`, { timeout: 2000 }).catch(() => 0);
  await dor(300);
  ok('no se ha ejecutado nada', (await v('wc.getTitle()')) === 'Mala', await v('wc.getTitle()'));
  // Aunque se colara algo en la página, no podría hacer nada.
  const n = pedidas.length,
    cuela = await js(`(async () => {
      const r = {}, prueba = async (k, f) => { try { await f(); r[k] = 'sí' } catch (e) { r[k] = 'no' } };
      await prueba('html', () => { document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="document.title=1">') });
      await prueba('eval', () => (0, eval)('1'));
      await prueba('red', () => fetch(${JSON.stringify(U)} + '/roba'));
      await prueba('manejador', () => { const g = document.createElement('div'); g.setAttribute('onclick', 'document.title = 1') });
      await prueba('guion', () => { const g = document.createElement('script'); g.src = 'https://diario.test/x.js'; document.body.append(g) });
      const m = document.createElement('iframe'); m.src = 'ruster://ajustes/'; document.body.append(m); await new Promise(s => setTimeout(s, 300)); m.remove();
      return r })()`);
  ok(
    'ni con código dentro',
    Object.values(cuela).every(x => x === 'no') && (await v('wc.getTitle()')) === 'Mala',
    cuela,
  );
  ok('ni sale nada', !pedidas.slice(n).some(x => /roba/.test(x)), pedidas.slice(n));
  await js("void (location.href = 'ruster://ajustes/')");
  await dor(500);
  ok('ni llega a los ajustes', /^ruster:..lectura/.test(await real()), await real());
  await js("void open('ruster://claves/')");
  await dor(500);
  ok('ni los abre aparte', await v('!v.pestanas.some(x => /claves/.test(x.url))'));
  await R(
    () =>
      (R.consola = R.consola.filter(
        x => !/Content Security|TrustedHTML|Trusted|violates|Refused|Framing|TrustedScript/i.test(x),
      )),
  );

  // De incógnito y con Tor: igual, y no queda nada.
  await R(() => {
    R.V.Ventana.prototype.conTor = async () => {};
    const T = process.mainModule.require(process.env.APP + '/network/tor.js');
    T.listo = async () => {};
    T.cifrada = () => '';
  });
  const guardado = await v('JSON.stringify(R.D.datos().lectura)');
  for (const k of ['privada', 'conTor']) {
    await R((_, x) => void R.V[x.k](x.u), { k, u: U + '/noticia?' + k });
    await dor(900);
    if (k === 'conTor') await v("wc.session.setProxy({ mode: 'direct' })");
    await va(U + '/noticia?' + k);
    await v('void v.w.webContents.executeJavaScript(x)', "ruster.di('lectura')");
    ok(
      k + ': se lee',
      (await dentro(true)) && (await hasta(async () => (await texto()).includes('Párrafo 12'))),
      await real(),
    );
    await js("ruster.lectura('vista', { tema: 'claro', tamano: 30 }).then(() => 1)");
    ok(k + ': la letra vale en su ventana', (await js("ruster.lectura('vista').then(x => x.tamano)")) === 30);
    foto(k);
    ok(
      k + ': no se apunta nada',
      (await v('JSON.stringify(R.D.datos().lectura)')) === guardado &&
        (await R((_, k) => !JSON.stringify(R.D.datos()).includes('noticia?' + k), k)),
    );
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
  }
  s.closeAllConnections();
  s.close();
});
