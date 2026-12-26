// Abre Ruster con la extensión de prueba y mira lo que hace su proceso de fondo. Lo lanza extensions-background.js.
const { app, session } = require('electron'),
  http = require('http');
const A = process.env.APP;
app.setPath('userData', process.env.DATA_DIR);
app.isDefaultProtocolClient = () => true;
app.setAsDefaultProtocolClient = () => true;
require(A + '/main.js');
const V = require(A + '/windows/window.js'),
  Z = require(A + '/extensions/extensions.js'),
  LENTO = +process.env.SLOW || 1,
  dor = ms => new Promise(r => setTimeout(r, ms * LENTO));
let bien = 0,
  mal = 0;
const ok = (n, c, x = '') => {
    c ? bien++ : mal++;
    if (!c) console.log('MAL', n, JSON.stringify(x));
  },
  hasta = async (f, ms = 8000) => {
    let r;
    for (const t = Date.now(); Date.now() - t < ms * LENTO; await dor(100))
      try {
        if ((r = await f())) return r;
      } catch {}
    return r;
  };
async function prueba() {
  const h = http
    .createServer((q, r) => {
      r.setHeader('content-type', 'text/html');
      r.end('<title>P</title><h1>Hola</h1>');
    })
    .listen(0, '127.0.0.1');
  await dor(300);
  const v = await hasta(() => [...V.ventanas][0]);
  await dor(1000);
  const puesta = Z.deCarpeta(__dirname, { v, p: v.actual });
  (await hasta(() => v.actual.pedidos[0])).fin(true);
  ok('se añade', (await puesta) === '');
  const b = () => Z.botones(v)?.[0];
  ok('pone su número y su color', await hasta(() => b()?.texto === '7' && b().color === '#c00000'), b());
  ok('dibuja su icono', await hasta(() => b().icono !== Z.icono('') && /^data:image\/png/.test(b().icono)), b());
  const U = `http://localhost:${h.address().port}`;
  v.carga(v.actual, U + '/');
  const wc = v.wc;
  await hasta(() => wc.getURL().startsWith(U) && !wc.isLoading());
  await dor(300);
  const pide = u => wc.executeJavaScript(`fetch('${u}').then(() => 'pasa', () => 'cortada')`);
  // El escudo corta lo mismo con ella que sin ella.
  const anuncio = () => pide('https://securepubads.g.doubleclick.net/tag/js/gpt.js?' + Math.random());
  v.actual.quitados = 0;
  await anuncio();
  await dor(300);
  ok('el escudo sigue', v.actual.quitados === 1, v.actual.quitados);
  const c = {
      x: 5,
      y: 5,
      pageURL: wc.getURL(),
      linkURL: '',
      srcURL: '',
      selectionText: '',
      mediaType: 'none',
      isEditable: false,
      frameURL: '',
    },
    m = await hasta(() => Z.menu(wc, c).find(x => /Marca de la/.test(x.label)));
  ok('su opción en el menú de la página', !!m);
  m?.click();
  ok('y al elegirla se entera', await hasta(() => b().texto === 'ok'), b());
  const id = b().id;
  v.pulsaExtension(id, { der: 700 });
  const t = await hasta(() => v.burbuja?.lista && v.burbuja.tam[0] === 264 && v.burbuja.vista.getBounds());
  ok('su ventanita, del tamaño que pide', t && t.width === 264 && t.height === 154 && t.x + t.width === 700, t);
  ok('y con el teclado', await hasta(() => v.burbuja.vista.webContents.isFocused()));
  v.pulsaExtension(id, { der: 700 });
  ok('otra vez, se cierra', !v.burbuja);
  await Z.activa(id, false);
  ok('apagada, ni menú ni botón', !Z.botones(v) && !Z.menu(wc, c).length);
  await Z.activa(id, true);
  ok('encendida, vuelve a trabajar', await hasta(() => b()?.texto === '7'));
  ok('y recuerda su menú', Z.menu(wc, c).length === 1);
  await Z.quita(id);
  ok('quitada, no queda', !Z.lista().length && !session.defaultSession.extensions.getAllExtensions().length);
  h.close();
}
app.whenReady().then(async () => {
  await prueba().catch(e => {
    mal++;
    console.log('MAL excepción', e.stack);
  });
  console.log(mal ? 'MAL' : 'OK', process.env.TEST_NAME, bien, 'bien,', mal, 'mal');
  app.exit(0);
});
