// Traducir páginas, con un motor de mentira: ofrecerlo, bajar las piezas, traducir, lo nuevo, volver y no tocar los campos.
const crypto = require('crypto'),
  http = require('http'),
  path = require('path'),
  zlib = require('zlib');
require('./harness')(async ({ R, ok, dor, hasta, barra, panel, va, foto: saca, mira, caja, tam }) => {
  /// El panel tarda un momento en tener su tamaño.
  const foto = async n => {
    await dor(500);
    saca(n);
  };
  const EN = 'This is the first paragraph of the story and it was written for all of the people in the city.',
    P = {
      '/noticia': `<html lang=en><title>News</title><h1>Hello <b>big</b> world</h1>
<p id=uno>${EN}</p><p id=dos>The <a href=/otra id=rojo>red</a> <b id=coche>car</b> &amp; the house &lt;b&gt;</p>
<nav id=menu><a href=/a>Home</a> <a href=/b>About</a></nav><p id=nota>Some words<sup><a href=#n>[2]</a></sup> and more</p><p id=pierde>It was <b><i>lost</i></b> today</p><p id=codigo>Run <code>npm install</code> now</p>
<pre id=pre>keep this code</pre><textarea id=area>secret words here</textarea><input id=campo value="typed words" placeholder="your name">
<input type=password id=clave value=hunter><div id=edita contenteditable>editable words</div><p id=no translate=no>Brand name</p>
<div style="height:3000px"></div><p id=lejos>Far away words</p><p id=rompe></p>
<script>rojo.onclick=e=>{e.preventDefault();document.title='pulsado'}</script>`,
      '/otra': `<html lang=en><title>Other</title><p id=uno>${EN}</p>`,
      '/es':
        '<html lang=en><title>Es</title><p>Esta es una página que está escrita en español aunque la etiqueta diga otra cosa, como pasa en muchas webs.</p>',
      '/fr':
        '<html lang=fr><title>Fr</title><p id=uno>Le conseil de la ville a voté pour les travaux dans la rue et les habitants sont contents avec cette décision.</p>',
    };
  const piezas = {},
    cuerpos = {},
    pedidas = [];
  let lenta = false;
  for (const k of ['traductor', 'fr-en', 'en-es']) {
    const b = Buffer.from(k.repeat(4000)),
      z = zlib.zstdCompressSync(b),
      h = x => crypto.createHash('sha256').update(x).digest('hex');
    cuerpos[`/${k}.zst`] = z;
    piezas[k] = [{ n: 'model', u: `p:${k}.zst`, t: z.length, h: h(z), d: h(b) }];
  }
  const s = http
    .createServer((q, w) => {
      if (cuerpos[q.url]) {
        pedidas.push(q.url);
        const b = cuerpos[q.url];
        w.writeHead(200, { 'content-length': b.length });
        if (!lenta) return w.end(b);
        w.write(b.subarray(0, 8));
        return;
      }
      w.writeHead(P[q.url] ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
      w.end('<!doctype html>' + (P[q.url] || ''));
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const S = `http://localhost:${s.address().port}`;
  await R(
    (_, [app, piezas, base, motor]) => {
      const pide = process.mainModule?.require || require;
      R.I = pide(app + '/language/translate.js');
      R.P = pide(app + '/language/pieces.js');
      R.P.mandos.piezas = piezas;
      R.P.mandos.bases = { p: base };
      R.I.mandos.motor = motor;
    },
    [path.resolve(process.env.APP), piezas, S + '/', path.join(__dirname, '../fixtures/fake-translate-engine.js')],
  );
  const b = barra.locator('#traduce'),
    es = c => hasta(async () => (await b.getAttribute('class')) === c, 8000),
    texto = (p, id) => p.evaluate(i => document.getElementById(i).textContent, id),
    boton = t => panel.getByRole('button', { name: t, exact: true });

  let p = await va(S + '/es');
  await dor(700);
  ok('en español no se ofrece, diga lo que diga la página', !(await b.isVisible()));
  p = await va(S + '/noticia');
  const html = await p.evaluate(() => document.body.innerHTML);
  ok('en inglés sale el botón', await es('ofrece'));
  ok('y no se ha bajado nada', !pedidas.length);
  await b.click();
  await hasta(() => boton('Traducir').isVisible());
  await caja('traducir');
  ok('dice lo que se baja', /La primera vez se bajan/.test(await panel.locator('.k').innerText()));
  await foto('ofrece');

  lenta = true;
  await boton('Traducir').click();
  ok('enseña cómo va', await hasta(() => panel.locator('progress').isVisible()));
  await foto('bajando');
  await boton('Cancelar').click();
  ok('se puede cancelar', await hasta(() => boton('Traducir').isVisible()));
  ok('y no deja nada a medias', !(await R(() => R.P.guardadas().length)) && (await es('ofrece')));
  lenta = false;
  await boton('Traducir').click();
  ok('al acabar traduce', await es('si'));
  ok('lo de arriba', await hasta(async () => (await texto(p, 'uno')).startsWith('This·en-es is·en-es')));
  ok('solo se baja lo que hace falta', !pedidas.includes('/fr-en.zst') && pedidas.includes('/en-es.zst'), pedidas);
  ok('lo de más abajo, después', await hasta(async () => (await texto(p, 'lejos')).includes('·')));
  const dos = await p.evaluate(() => {
    const e = document.getElementById('dos');
    return { t: e.textContent, orden: [...e.children].map(x => x.id).join(), hijos: e.querySelectorAll('*').length };
  });
  ok('las palabras que cambian de sitio se llevan su enlace', dos.orden === 'coche,rojo', dos);
  ok('lo que parece HTML se queda en texto', dos.hijos === 2 && dos.t.includes('<b·en-es>'), dos);
  await p.locator('#rojo').click();
  ok('y el enlace sigue haciendo lo suyo', (await p.title()) === 'pulsado');
  ok('cada cosa de un menú, por su lado', (await texto(p, 'menu')) === 'Home·en-es About·en-es');
  ok(
    'las llamadas a notas, en su sitio',
    (await texto(p, 'nota')) === 'Some·en-es words·en-es[2] and·en-es more·en-es',
  );
  ok(
    'si el motor pierde una marca, no sale dos veces',
    (await texto(p, 'pierde')) === 'It·en-es was·en-es lost·en-es today·en-es',
    await texto(p, 'pierde'),
  );
  ok('el código no se toca', (await texto(p, 'codigo')) === 'Run·en-es npm install now·en-es');
  const campos = await p.evaluate(() => [
    document.getElementById('pre').textContent,
    document.getElementById('area').value,
    document.getElementById('campo').value,
    document.getElementById('campo').placeholder,
    document.getElementById('clave').value,
    document.getElementById('edita').textContent,
    document.getElementById('no').textContent,
  ]);
  ok(
    'ni los campos, lo que se escribe o lo que la web protege',
    campos.join('|') === 'keep this code|secret words here|typed words|your name|hunter|editable words|Brand name',
    campos,
  );
  await foto('traducida');
  await p.evaluate(() => {
    const x = document.createElement('p');
    x.id = 'nuevo';
    x.textContent = 'Some new words';
    document.body.prepend(x);
    document.getElementById('uno').firstChild.data = 'Changed by the page';
  });
  ok('lo nuevo también', await hasta(async () => (await texto(p, 'nuevo')).startsWith('Some·en-es')));
  ok('y lo que la web cambia', await hasta(async () => (await texto(p, 'uno')).startsWith('Changed·en-es')));
  await p.evaluate(() => {
    document.getElementById('nuevo').remove();
    document.getElementById('uno').firstChild.data = 'This is the first paragraph again';
  });
  await hasta(async () => (await texto(p, 'uno')).startsWith('This·en-es'));

  await b.click();
  await hasta(() => boton('Ver el original').isVisible());
  await foto('ya-traducida');
  await boton('Ver el original').click();
  ok('vuelve al original', await es('ofrece'));
  ok(
    'tal como estaba',
    (await p.evaluate(() => document.body.innerHTML)) === html.replace(EN, 'This is the first paragraph again'),
  );

  // Al seguir un enlace de la misma web, se sigue traduciendo.
  await R(() => R.I.empieza([...R.V.ventanas][0], [...R.V.ventanas][0].actual));
  await es('si');
  p = await va(S + '/otra');
  ok('en la misma web sigue sola', await hasta(async () => (await texto(p, 'uno')).includes('·en-es')));

  p = await va(S + '/fr');
  ok('otro idioma se ofrece, no se traduce solo', await es('ofrece'));
  await b.click();
  await panel.getByRole('combobox', { name: 'Con el francés' }).selectOption('siempre');
  ok(
    'siempre: baja y traduce, por el inglés',
    await hasta(async () => (await texto(p, 'uno')).includes('·fr-en+en-es')),
  );
  await va(S + '/es');
  p = await va(S + '/fr');
  ok('y la próxima vez, sola', await hasta(async () => (await texto(p, 'uno')).includes('·fr-en+en-es')));
  p = await va('ruster://ajustes/#idiomas');
  ok('Ajustes dice lo bajado', await hasta(() => p.getByText('Traducir del francés al inglés').isVisible()));
  ok('y lo elegido', await p.getByText('Se traduce siempre').isVisible());
  await mira('ajustes', p);
  await dor(300);
  await foto('ajustes');
  await p.getByRole('button', { name: 'Borrar', exact: true }).nth(1).click();
  ok('y se borra', await hasta(() => R(() => R.P.guardadas().length === 2)));
  await R(() => {
    const v = [...R.V.ventanas][0];
    R.I.elige(v, 'idiomas', 'fr', 'nunca');
  });
  await va(S + '/es');
  await va(S + '/fr');
  await dor(900);
  ok('nunca: no se ofrece', !(await b.isVisible()));

  // El motor se cae: la página se queda en su idioma y se dice.
  p = await va(S + '/noticia');
  await es('ofrece');
  await p.evaluate(() => (document.getElementById('rompe').textContent = 'These words ROMPE the engine'));
  await R(() => R.I.empieza([...R.V.ventanas][0], [...R.V.ventanas][0].actual));
  ok(
    'si el motor se cae, vuelve el original',
    await hasta(async () => (await R(() => [...R.V.ventanas][0].actual.traduce.mal)) !== ''),
  );
  ok('entero', !(await p.evaluate(() => document.body.innerHTML)).includes('·'));
  await b.click();
  ok('y se dice', await hasta(() => panel.getByText('No se ha podido traducir').isVisible()));
  await foto('mal');
  await panel.keyboard.press('Escape');

  // Lo seleccionado, desde el botón derecho.
  await R(({ Menu }) => {
    const o = Menu.buildFromTemplate;
    Menu.buildFromTemplate = m => {
      R.menu = m;
      const x = o.call(Menu, m);
      x.popup = () => {};
      return x;
    };
  });
  await p.evaluate(() => {
    const r = document.createRange();
    r.selectNodeContents(document.getElementById('uno'));
    getSelection().removeAllRanges();
    getSelection().addRange(r);
  });
  await p.locator('#uno').click({ button: 'right', position: { x: 60, y: 8 } });
  ok('el menú lo ofrece', await hasta(() => R(() => R.menu?.some(x => /^Traducir «/.test(x.label)))));
  await R(() => R.menu.find(x => /^Traducir «/.test(x.label)).click());
  ok(
    'y sale en el panel',
    await hasta(async () => (await panel.locator('.sale').innerText()).startsWith('This·en-es')),
  );
  await caja('traduccion');
  await foto('seleccion');
  await panel.keyboard.press('Escape');

  // De incógnito: funciona, no guarda lo elegido y lo que baja se va con la ventana.
  await R(() => {
    const v = [...R.V.ventanas][0];
    for (const x of R.P.guardadas()) R.P.quita(x.k);
    v.antes = JSON.stringify(R.D.datos().traducir);
    R.priv = R.V.privada();
  });
  await dor(600);
  await R((_, u) => R.priv.carga(R.priv.actual, u), S + '/noticia');
  ok('de incógnito también se ofrece', await hasta(() => R(() => R.priv.actual.traduce?.estado === 'ofrece')));
  await R(() => {
    R.I.elige(R.priv, 'idiomas', 'en', 'siempre');
    return R.I.empieza(R.priv, R.priv.actual);
  });
  ok('y traduce', await hasta(() => R(() => R.priv.actual.traduce.estado === 'si')));
  const fuera = () =>
    R(() => {
      const { mainModule } = process,
        fs = (mainModule?.require || require)('fs'),
        os = (mainModule?.require || require)('os');
      return fs.readdirSync(os.tmpdir()).filter(x => x.startsWith('ruster-idiomas-')).length;
    });
  ok(
    'sin guardar ni la elección ni las piezas',
    await R(() => !R.P.guardadas().length && JSON.stringify(R.D.datos().traducir) === [...R.V.ventanas][0].antes),
  );
  ok('están aparte', (await fuera()) > 0);
  const habia = await fuera();
  await R(() => R.cierra(R.priv));
  ok('y al cerrarla se borran', await hasta(async () => (await fuera()) < habia));
  await tam(420, 460);
  await va(S + '/noticia');
  await es('ofrece');
  await b.click();
  await hasta(() => boton('Traducir').isVisible());
  await caja('en estrecho');
  await foto('estrecho');
  s.closeAllConnections();
  s.close();
});
