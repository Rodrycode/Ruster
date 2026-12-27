// Abre Ruster con dos extensiones iguales, una sin permisos y otra con ellos, y mira qué le llega a cada una. Lo lanza extensions-limits.js.
const { app } = require('electron'),
  fs = require('fs'),
  http = require('http'),
  path = require('path');
const A = process.env.APP;
app.setPath('userData', process.env.DATA_DIR);
app.setPath('downloads', path.join(process.env.DATA_DIR, 'bajadas'));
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
    if (!c) console.log('MAL', n, JSON.stringify(x)?.slice(0, 900));
  },
  hasta = async (f, ms = 8000) => {
    let r;
    for (const t = Date.now(); Date.now() - t < ms * LENTO; await dor(100))
      try {
        if ((r = await f())) return r;
      } catch {}
    return r;
  },
  enWeb = (v, u) => hasta(() => v.wc.getURL().startsWith(u) && !v.wc.isLoading());
async function prueba() {
  const h = http
    .createServer((q, r) => {
      r.setHeader('content-type', 'text/html');
      r.setHeader('set-cookie', ['sesion=SECRETO' + q.url.length + '; HttpOnly; Path=/']);
      r.end('<title>Titulo privado</title>Hola');
    })
    .listen(0, '127.0.0.1');
  await dor(300);
  const P = h.address().port,
    U = `http://localhost:${P}`,
    AJENA = `http://127.0.0.1:${P}`,
    v = await hasta(() => [...V.ventanas][0]);
  await dor(1000);
  const FONDO = fs.readFileSync(path.join(__dirname, 'background.js')),
    pon = async (nombre, m) => {
      const dir = fs.mkdtempSync(path.join(process.env.DATA_DIR, 'ext-'));
      fs.writeFileSync(
        path.join(dir, 'manifest.json'),
        JSON.stringify({
          manifest_version: 3,
          name: nombre,
          version: '1',
          background: { service_worker: 'background.js' },
          options_page: 'page.html',
          ...m,
        }),
      );
      fs.writeFileSync(path.join(dir, 'background.js'), FONDO);
      fs.writeFileSync(path.join(dir, 'page.html'), '<!doctype html><title>Suya</title>Suya');
      const antes = Z.lista().map(y => y.id),
        r = Z.deCarpeta(dir, { v, p: v.actual });
      (await hasta(() => v.actual.pedidos[0])).fin(true);
      ok('se añade ' + nombre, (await r) === '');
      const id = Z.lista().find(y => !antes.includes(y.id)).id,
        w = new V.Ventana();
      w.nueva(Z.opciones(id));
      const pag = await hasta(() => w.wc?.getURL().endsWith('/page.html') && !w.wc.isLoading() && w.wc);
      return {
        id,
        pag,
        js: c =>
          pag.executeJavaScript(
            `(async () => { try { return await (${c}) } catch (e) { return 'NO ' + e.message } })()`,
          ),
        di: a => pag.executeJavaScript(`chrome.runtime.sendMessage(${JSON.stringify(a)})`),
      };
    };
  const nada = await pon('Nada', {}),
    una = await pon('Una', {
      permissions: ['cookies', 'tabs', 'webNavigation'],
      host_permissions: ['http://localhost/*'],
    });
  // También desde sus páginas, no solo desde el fondo.
  const OYE = `(window.oido = [], chrome.cookies?.onChanged?.addListener(c => oido.push(['cookies', c])), chrome.tabs.onUpdated.addListener((...a) => oido.push(['tabs', a])), chrome.webNavigation?.onCommitted?.addListener(a => oido.push(['nav', a])), 1)`;
  await nada.js(OYE);
  await una.js(OYE);
  await dor(500);
  v.elige(v.pestanas[0]);
  v.carga(v.actual, U + '/uno');
  await enWeb(v, U);
  const enUna = await hasta(async () => {
    const r = await una.di('oido');
    return JSON.stringify(r).includes('SECRETO4') && r;
  });
  v.carga(v.actual, AJENA + '/ajena');
  await enWeb(v, AJENA);
  await dor(1500);
  const todo = async e => JSON.stringify([await e.di('oido'), await e.js('oido')]);
  const n = await todo(nada),
    u = await todo(una);
  ok('la que tiene permiso recibe las cookies de sus webs', !!enUna && u.includes('SECRETO4'), u);
  ok('pero no las de otras', !u.includes('SECRETO6'), u);
  ok('y sabe por dónde se va', u.includes('"nav"') && u.includes('/uno'), u);
  ok('la que no tiene ninguno, ni una cookie', !n.includes('SECRETO') && !n.includes('"cookies"'), n);
  ok('ni qué webs se abren', !n.includes(String(P)) && !n.includes('Titulo privado') && !n.includes('"nav"'), n);
  ok('aunque sí que algo ha cargado', n.includes('"tabs"'), n);

  const q = JSON.stringify(await nada.js('chrome.tabs.query({})'));
  ok('ni preguntando por las pestañas', /"id":/.test(q) && !q.includes(String(P)) && !q.includes('Titulo'), q);
  ok(
    'ni tanteando una dirección',
    JSON.stringify(await nada.js(`chrome.tabs.query({ url: 'http://127.0.0.1/*' })`)) === '[]',
  );
  const w = JSON.stringify(await nada.js('chrome.windows.getAll({ populate: true })'));
  ok('ni por las ventanas', !w.includes(String(P)) && !w.includes('Titulo'), w);
  const c = JSON.stringify(await una.js('chrome.tabs.query({})'));
  ok('la que tiene «tabs» sí las ve', c.includes(AJENA) && c.includes('Titulo privado'), c);

  // Hacerse pasar por la otra.
  const falsa = `(globalThis.electron ? electron.invokeExtension('${una.id}', 'cookies.getAll', {}, {}) : 'NO hay')`,
    f = JSON.stringify(await nada.js(falsa));
  ok('no puede pedir con el nombre de otra', !f.includes('SECRETO'), f);
  await nada.js(
    `(globalThis.electron?.addExtensionListener('${una.id}', 'cookies.onChanged', c => oido.push(['robada', c])), 1)`,
  );
  await dor(300);
  v.carga(v.actual, U + '/dosdos');
  await enWeb(v, U + '/dosdos');
  await dor(1200);
  const r = await todo(nada);
  ok('ni apuntarse a los avisos de otra', !r.includes('robada') && !r.includes('SECRETO'), r);
  ok(
    'con su nombre sigue funcionando',
    !String(await una.js(`chrome.cookies.getAll({ url: '${U}/' }).then(l => l.length)`)).startsWith('NO'),
  );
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
