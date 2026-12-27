// Leer en voz alta: primero con la voz de verdad del equipo, si la hay y sin que suene, y luego con una de mentira para mirar cada paso.
const fs = require('fs'),
  http = require('http'),
  path = require('path');
if (process.platform === 'linux') {
  // El sonido, a ninguna parte.
  fs.writeFileSync(path.join(process.env.HOME, '.libao'), 'default_driver=null\n');
  const d = path.join(process.env.XDG_CONFIG_HOME, 'speech-dispatcher');
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(
    path.join(d, 'speechd.conf'),
    'AudioOutputMethod "libao"\nAddModule "espeak-ng" "sd_espeak-ng" "espeak-ng.conf"\nDefaultModule espeak-ng\n',
  );
}
const P = n =>
    `<p>Primera frase del párrafo ${n}, con sus comas y todo. ¿Segunda frase, <b>con negrita</b>\n dentro? Y la tercera, que acaba ya.</p>`,
  PAGINA = `<!doctype html><html lang="es"><title>Artículo - Web</title><article><h1>Artículo</h1><p id=sel>Hola a todos. Esto es <i>lo seleccionado</i>.</p>${Array.from({ length: 12 }, (_, i) => P(i + 1)).join('')}</article><textarea id=caja>Texto de una casilla. Con dos frases.</textarea><script>
    addEventListener('load', () => (window.voces = speechSynthesis.getVoices().length));</script></html>`;
require('./harness')(async ({ a, R, ok, dor, hasta, barra, tam, foto, mira, pag }) => {
  const s = http.createServer((q, r) => r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGINA));
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const U = `http://diario.test:${s.address().port}/nota`,
    v = (f, x) =>
      R(
        new Function(
          '_',
          'x',
          'const v = [...globalThis.R.V.ventanas].at(-1), p = v.actual, wc = p.vista.webContents; return ' + f,
        ),
        x,
      ),
    js = t => v('wc.executeJavaScript(x)', t),
    va = async () => {
      await v('void v.carga(p, x)', U);
      await hasta(() => v('!p.cargando && !p.pide && wc.getURL() === x && !!p.articulo', U));
    },
    marcada = () => js("[...(CSS.highlights.get('ruster-voz') || [])].map(r => r.toString()).join()"),
    vb = () => hasta(() => a.windows().findLast(p => !p.isClosed() && /voice-bar/.test(p.url())), 4000),
    fuera = () => hasta(() => v('!v.voz')),
    selecciona = () => js("getSelection().selectAllChildren(document.getElementById('sel'))"),
    lee = t => v('void v.leeEnVoz(p, x)', t);
  await tam(1200, 860);
  await va();
  await dor(500);
  if (process.platform === 'linux')
    ok('las webs no ven las voces', (await js('voces + speechSynthesis.getVoices().length')) === 0);

  // La de verdad.
  await selecciona();
  await lee('Hola a todos. Esto es lo seleccionado.');
  let b = await vb();
  const suena = await hasta(async () => {
    if (await v('!v.voz')) return 'acaba';
    return (
      (await b.evaluate(() => document.body.className === 'mal' && document.getElementById('dice').textContent)) || ''
    );
  }, 20000);
  console.log('· voz de verdad:', suena);
  ok(
    'la voz del equipo lee hasta el final, o dice que no hay',
    suena === 'acaba' || /no tiene voces/.test(suena),
    suena,
  );
  await v('v.callaVoz()');

  // La de mentira: apunta lo que se le pide y no acaba hasta que se le dice.
  await a.context().addInitScript(() => {
    if (!/voice-bar/.test(location.href)) return;
    const F = (window.F = { dichas: [], u: null, voces: null }),
      voz = (name, lang, localService = true, d = false) => ({ name, lang, localService, default: d, voiceURI: name });
    F.voces = [
      voz('English', 'en-US', true, true),
      voz('Nube', 'es-ES', false),
      voz('Ana', 'es-ES'),
      voz('Luis', 'es-MX'),
      voz('Ana+Raro', 'es-ES'),
    ];
    window.SpeechSynthesisUtterance = function (t) {
      this.text = t;
    };
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => (window.SIN ? F.voces.filter(x => !x.localService) : F.voces),
        speak: u => {
          F.dichas.push([u.text, u.voice.name, u.rate]);
          F.u = u;
          setTimeout(() => u.onstart?.());
        },
        cancel: () => {
          const u = F.u;
          F.u = null;
          u?.onerror?.({ error: 'interrupted' });
        },
      },
    });
    F.sigue = () => {
      const u = F.u;
      F.u = null;
      u?.onend();
    };
  });
  const abre = async t => {
      await lee(t);
      const p = await vb();
      await hasta(() => p.evaluate(() => window.F?.dichas.length > 0));
      await dor(200);
      return p;
    },
    dichas = () => b.evaluate(() => window.F.dichas),
    sigue = async () => {
      await b.evaluate(() => window.F.sigue());
      await dor(150);
    };
  await selecciona();
  b = await abre('Hola a todos. Esto es lo seleccionado.');
  ok('lee la primera frase de lo seleccionado', (await dichas())[0]?.[0] === 'Hola a todos.', await dichas());
  ok('con una voz local de su idioma', (await dichas())[0]?.[1] === 'Ana', await dichas());
  ok(
    'las que mandan el texto fuera no salen',
    (await b.evaluate(() => [...document.getElementById('voz').options].map(o => o.text).join())) === 'Ana,Luis',
  );
  ok('y la marca en la página', (await marcada()) === 'Hola a todos.', await marcada());
  await mira('barra', b);
  foto('seleccion');
  await sigue();
  ok(
    'sigue con la otra',
    (await marcada()) === 'Esto es lo seleccionado.' && (await dichas()).length === 2,
    await marcada(),
  );
  await sigue();
  ok('y al acabar se va', (await fuera()) && !(await marcada()));

  // Un artículo entero: en modo lectura.
  b = await abre();
  ok('entra en el modo lectura', /^ruster:..lectura/.test(await v('wc.getURL()')), await v('wc.getURL()'));
  await hasta(() => marcada());
  for (let i = 0; i < 3 && !/Hola/.test(await marcada()); i++) await sigue();
  for (let i = 0; i < 6 && !/^¿Segunda/.test(await marcada()); i++) await sigue();
  ok(
    'una frase con negrita y salto de línea es una',
    /^¿Segunda frase, con negrita\s+dentro\?$/.test(await marcada()),
    await marcada(),
  );
  ok(
    'y se dice sin el salto',
    /^¿Segunda frase, con negrita +dentro\?$/.test((await dichas()).at(-1)[0]),
    (await dichas()).at(-1),
  );
  foto('articulo');
  let n = (await dichas()).length;
  await b.click('#pausa');
  await dor(150);
  ok(
    'en pausa no sigue',
    (await dichas()).length === n &&
      (await b.evaluate(() => !window.F.u && document.getElementById('pausa').title === 'Seguir')),
  );
  await b.click('#pausa');
  await dor(150);
  ok(
    'y vuelve por la misma frase',
    (await dichas()).length === n + 1 && (await dichas()).at(-1)[0] === (await dichas())[n - 1][0],
  );
  await b.selectOption('#ritmo', '1.5');
  await dor(200);
  ok('la velocidad cambia al momento', (await dichas()).at(-1)[2] === 1.5, (await dichas()).at(-1));
  ok('y se recuerda', (await v('R.D.datos().voz.ritmo')) === 1.5);
  await b.selectOption('#voz', { index: 1 });
  await dor(200);
  ok(
    'la voz también',
    (await dichas()).at(-1)[1] === 'Luis' && (await v('R.D.datos().voz.voces.es')) === 'Luis',
    await v('R.D.datos().voz'),
  );
  const donde = await marcada();
  await b.click('#despues');
  await dor(150);
  ok('frase siguiente', (await marcada()) !== donde);
  await b.click('#antes');
  await dor(150);
  ok('y anterior', (await marcada()) === donde);
  for (let i = 0; i < 24; i++) await sigue();
  await dor(900);
  ok('la página la sigue', (await js('scrollY')) > 100, await js('scrollY'));
  foto('sigue');
  await tam(560, 460);
  await mira('barra estrecha', b);
  foto('estrecha');
  await tam(1200, 860);
  const [zona, alto] = await v('[v.zona(), v.w.getContentSize()[1]]');
  ok('la barra no tapa la página', zona.y + zona.height + 48 === alto, [zona, alto]);
  await v('void v.recarga()');
  ok('al irse de la página se calla', await fuera());
  await hasta(() => v('!p.cargando && !!p.articulo'));

  // Lo que no se encuentra en la página, como lo de una casilla: se lee, sin marcar.
  await js('getSelection().removeAllRanges()');
  b = await abre('Texto de una casilla. Con dos frases.');
  ok('lee lo de una casilla', (await dichas())[0][0] === 'Texto de una casilla.' && !(await marcada()), await dichas());
  await b.keyboard.press('Escape').catch(() => 0); // La barra se cierra con la tecla a medias.
  ok('Esc lo deja', await fuera());
  // Una web con trampas en lo que se le lee no ejecuta nada en la barra.
  b = await abre('<img src=x onerror="document.title=1"> hola');
  ok('el texto es solo texto', await b.evaluate(() => !document.querySelector('img') && document.title !== '1'));
  await v('v.callaVoz()');
  // Solo con voces de fuera: no lee.
  await a.context().addInitScript(() => (window.SIN = true));
  await lee('Hola a todos.');
  b = await vb();
  ok(
    'sin voces del equipo no lee, y lo dice',
    await hasta(
      () =>
        b.evaluate(() => /no tiene voces/.test(document.getElementById('dice').textContent) && !window.F.dichas.length),
      9000,
    ),
  );
  await mira('sin voces', b);
  foto('sin-voces');
  await b.click('#cierra').catch(() => 0);
  ok('se cierra', await fuera());

  // De incógnito no se apunta lo que se elija.
  await R((_, u) => void R.V.privada(u), U);
  await dor(1200);
  await v('v.vozDice(null)');
  await v(
    "(v.voz = { p, vista: { webContents: { isDestroyed: () => true }, setVisible() {}, setBounds() {} } }, v.vozDice({ o: 'pon', ritmo: 2 }), v.voz = null)",
  );
  ok(
    'de incógnito no se recuerda',
    (await v('v.ajusteVoz().ritmo')) === 2 && (await v('R.D.datos().voz.ritmo')) === 1.5,
  );
  await R(() => R.cierra([...R.V.ventanas].at(-1)));
  s.closeAllConnections();
  s.close();
});
