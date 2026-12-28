// La lista de lectura: guardar con un clic, el panel, leer sin conexión, y que de una ventana privada no quede nada.
const fs = require('fs'),
  http = require('http'),
  path = require('path');
const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
  P = n =>
    `<p>Párrafo ${n}. Este es un texto de prueba con bastantes palabras, comas y puntos, para que se note que es un artículo.</p>`,
  ART = t =>
    `<!doctype html><html lang="es"><title>${t} - Diario</title><article><h1>${t}</h1>${[1, 2, 3, 4].map(P).join('')}
    <img src="/foto.png" width="300" height="200" alt="La foto">${[5, 6, 7, 8, 9].map(P).join('')}</article></html>`;
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, tam, foto, mira }) => {
  const pedidas = [];
  let viva = true;
  const s = http.createServer((q, r) => {
    if (!viva) return q.socket.destroy();
    pedidas.push([q.url, q.headers.cookie || '']);
    if (q.url === '/foto.png')
      return r.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' }).end(PNG);
    r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'set-cookie': 'c=1' });
    r.end(
      /portada/.test(q.url)
        ? '<title>Portada</title><h1>Portada</h1>'
        : ART(/otra/.test(q.url) ? 'Otra noticia' : 'La noticia'),
    );
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://diario.test:${s.address().port}`,
    v = (f, x) =>
      R(
        new Function(
          '_',
          'x',
          'const v = [...globalThis.R.V.ventanas].at(-1), p = v.actual, wc = p?.vista?.webContents; return ' + f,
        ),
        x,
      ),
    js = t => v('wc.executeJavaScript(x)', t),
    va = async u => {
      await v('void v.carga(p, x)', u);
      await hasta(() => v('!p.cargando && !p.pide && wc.getURL() === x', u));
    },
    datos = () => R(() => R.D.datos().leerLuego),
    carpeta = await R(() => R.D.carpeta() + '/lecturas'),
    archivos = () => (fs.existsSync(carpeta) ? fs.readdirSync(carpeta) : []),
    lis = () => panel.locator('.lec').innerText();
  await tam(1200, 860);
  await va(U + '/noticia');
  await hasta(() => v('!!p.articulo'));
  await dor(300);
  await barra.click('#luego');
  ok('con un clic se guarda', await hasta(async () => (await datos()).length === 1), await datos());
  ok(
    'avisa, con la lista a mano',
    await hasta(() => panel.evaluate(() => /Guardada para leer después\s*Ver la lista/.test(document.body.innerText))),
  );
  foto('aviso');
  ok(
    'la cinta queda marcada',
    await hasta(() => barra.evaluate(() => document.getElementById('luego').className === 'si')),
  );
  ok(
    'el artículo queda en su archivo, con la foto dentro',
    await hasta(
      () =>
        archivos().length === 1 && /data:image\/png/.test(fs.readFileSync(path.join(carpeta, archivos()[0]), 'utf8')),
      8000,
    ),
    archivos(),
  );
  if (process.platform !== 'win32')
    ok('solo lo lee el usuario', (fs.statSync(path.join(carpeta, archivos()[0])).mode & 0o77) === 0);
  ok('la foto se pidió sin cookies', pedidas.filter(x => x[0] === '/foto.png').at(-1)[1] === '', pedidas);
  await va(U + '/portada');
  await v('v.cierraPanel()');
  await barra.click('#luego');
  await hasta(async () => (await datos()).length === 2);
  await dor(800);
  ok(
    'una que no es artículo también, pero sin copia',
    !(await datos())[0].articulo && archivos().length === 1,
    await datos(),
  );
  await v('v.cierraPanel()');
  await barra.click('#luego');
  ok(
    'si ya estaba, enseña la lista',
    await hasta(async () => /Por leer[\s\S]*Portada[\s\S]*La noticia/.test(await lis())),
    await v('v.abierto'),
  );
  ok('dice cuáles van sin conexión', /min · sin conexión/.test(await lis()), await lis());
  await dor(300);
  await mira('lista', panel);
  foto('lista');
  await panel.locator('.lec .ex', { hasText: 'Portada' }).locator('.fija').first().click();
  ok(
    'lo leído va aparte',
    await hasta(async () => /Por leer[\s\S]*La noticia[\s\S]*Leídas[\s\S]*Portada/.test(await lis())),
    await lis(),
  );
  await dor(200);
  foto('leidas');
  await v('v.cierraPanel()');
  await va(U + '/otra');
  await v('v.listaLectura()');
  await panel.locator('.lec .b button').click();
  await hasta(async () => (await datos()).length === 3 && archivos().length === 2);
  await dor(500);

  // Sin conexión.
  viva = false;
  s.closeAllConnections();
  await v('v.ses.clearCache()');
  await v('v.cierraPanel()');
  await v('v.listaLectura()');
  await panel.locator('.lec .abre', { hasText: 'La noticia' }).click();
  ok(
    'se lee sin conexión',
    await hasta(() => js('/Párrafo 9/.test(document.body.innerText)').catch(() => false), 8000),
    await v('wc.getURL()'),
  );
  ok('con su foto', await hasta(() => js("document.querySelector('#cuerpo img')?.naturalWidth === 1")));
  ok('la barra enseña su web', (await barra.locator('#u').inputValue()) === U + '/noticia');
  ok('y pasa a leída', (await datos()).find(x => x.url.endsWith('/noticia')).leida === true);
  foto('sin-conexion');
  viva = true;

  // Quitar.
  await v('v.listaLectura()');
  await panel.locator('.lec .ex', { hasText: 'La noticia' }).locator('.fija').last().click();
  ok(
    'al quitarla se borra su archivo',
    await hasta(async () => (await datos()).length === 2 && archivos().length === 1),
    archivos(),
  );
  await v('v.cierraPanel()');

  // Lo que no puede guardar nada: incógnito y Tor, aunque se pida a mano, y las páginas de Ruster.
  const antes = JSON.stringify([await datos(), archivos()]);
  for (const clase of ['privada', 'conTor']) {
    await R((_, u) => void R.V.privada(u), U + '/noticia?' + clase);
    await hasta(() => v('!!v.privada && !!p && !p.cargando && !!p.articulo'), 8000);
    if (clase === 'conTor') await v('void (v.tor = true)'); // Sin red de Tor en las pruebas: solo la clase de ventana.
    await v('v.pinta()');
    await dor(300);
    ok(
      clase + ': no sale el botón',
      await v('v.w.webContents.executeJavaScript("document.getElementById(\'luego\').hidden")'),
    );
    await v('v.leeLuego()');
    await v('v.listaLectura()');
    await v("v.w.webContents.executeJavaScript(\"ruster.di('luego'); ruster.di('lecturas', { o: 'guarda' })\")");
    await v('v.menuPrincipal()');
    ok(clase + ': ni en el menú', !(await v("v.menu.some(x => x.texto === 'Lista de lectura')")));
    await dor(700);
    ok(clase + ': no se guarda nada', JSON.stringify([await datos(), archivos()]) === antes);
    if (clase === 'conTor') await v('void (v.tor = false)');
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
    await dor(400);
  }
  await v("void v.carga(p, 'ruster://ajustes/')");
  await dor(900);
  ok('en las páginas de Ruster no sale', await barra.evaluate(() => document.getElementById('luego').hidden));
  await v("void v.carga(p, 'about:blank')");
  // Una web no puede pedirla.
  await va(U + '/otra');
  ok('las webs no la ven', (await js('typeof ruster')) === 'undefined');
  s.closeAllConnections();
  s.close();
});
