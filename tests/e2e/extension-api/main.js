// Abre Ruster con una extensión que usa las funciones que faltaban y mira qué le contestan. Lo lanza extensions-api.js.
const { app } = require('electron'),
  fs = require('fs'),
  http = require('http'),
  path = require('path');
const A = process.env.APP;
app.setPath('userData', process.env.DATA_DIR);
// Los textos se comprueban en español, esté como esté el equipo.
fs.writeFileSync(path.join(process.env.DATA_DIR, 'idioma'), 'es\n');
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
      const u = new URL(q.url, 'http://localhost');
      if (u.pathname === '/entra') return r.writeHead(302, { location: u.searchParams.get('a') + '?code=7' }).end();
      if (u.pathname === '/archivo')
        return r.writeHead(200, { 'content-type': 'application/octet-stream' }).end('hola');
      r.setHeader('content-type', 'text/html');
      r.end('<!doctype html><html lang="pt"><title>P</title><body style="background:#0a0">Hola');
    })
    .listen(0, '127.0.0.1');
  await dor(300);
  const U = `http://localhost:${h.address().port}`,
    v = await hasta(() => [...V.ventanas][0]);
  await dor(1000);
  const puesta = Z.deCarpeta(__dirname, { v, p: v.actual });
  (await hasta(() => v.actual.pedidos[0])).fin(true);
  ok('se añade', (await puesta) === '');
  const id = Z.lista()[0].id;
  const web = v.actual;
  v.carga(web, U + '/');
  await enWeb(v, U);
  // Habla con su proceso de fondo desde una página suya, en otra ventana para que delante siga la web.
  const otra = new V.Ventana();
  otra.nueva(Z.opciones(id));
  const pag = await hasta(() => otra.wc?.getURL().endsWith('/page.html') && !otra.wc.isLoading() && otra.wc);
  const di = (...a) =>
    Promise.race([
      pag.executeJavaScript(`chrome.runtime.sendMessage(${JSON.stringify(a)})`),
      dor(12e3).then(() => 'tarda'),
    ]);
  v.w.focus();
  await hasta(() => v.w.isFocused(), 2000);

  const al = await di('almacen');
  ok('«sync» y «local» van por separado', al?.local?.a === 1 && !Object.keys(al.sync).length, al);
  ok(
    'y se sabe cuál ha cambiado',
    al?.cambios?.some(c => c[0] === 'sync' && c[1] === 'b'),
    al,
  );

  const e = await di('errores');
  ok('el error, en lastError', e?.funcion?.error === 'No tab with id: 99999.' && e.funcion.r === undefined, e);
  ok('que se borra al acabar', e?.limpio, e);
  ok('y en la promesa', e?.promesa?.error === 'No tab with id: 99999.', e);
  ok('también los de Chromium', /Could not establish connection/.test(e?.chromium?.error), e);
  ok('el proxy dice que no puede', /denied/.test(e?.proxy?.error), e);
  ok('lo que no hay, lo dice', /bookmarks\.search no está disponible/.test(e?.marcadores?.error), e);
  ok('los ajustes contestan', e?.ajuste?.r?.levelOfControl === 'not_controllable', e);
  ok('los programas del equipo, no', /host not found/.test(e?.programa?.error) && /host not found/.test(e?.puerto), e);
  ok('un aviso se puede quitar', String(await di('avisos')) === 'true,false');

  const c = await di('contextos');
  ok('sus páginas abiertas, sin cerrar Ruster', String(c?.tipos) === 'BACKGROUND,OFFSCREEN_DOCUMENT,TAB', c);
  ok('y se pueden filtrar', c?.oculto === 1, c);
  const me = await hasta(() => di('medios'));
  ok('un documento oculto no abre el micrófono, ni cierra Ruster', String(me) === '0,NotAllowedError,undefined', me);

  const p = await di('pestanas');
  ok('la pestaña de esta ventana', p?.aqui?.length === 1 && p.aqui[0] === U + '/', p);
  ok('la marcada', p?.marcada === 1, p);
  ok('su tamaño, sin decir cuál', p?.zoom === 1, p);
  ok('el fondo no es una pestaña', p?.yo === null, p);
  ok('el idioma de la página', p?.idioma === 'pt', p);
  ok(
    'una página suya sí sabe cuál es',
    (await pag.executeJavaScript('chrome.tabs.getCurrent().then(t => t.id)')) === pag.id,
  );
  const f = await di('captura');
  ok('captura la pestaña', /^data:image\/png;base64,.{200}/.test(f?.r), f);
  ok('o en JPEG', /^data:image\/jpeg;base64,.{200}/.test((await di('capturaJpeg'))?.r));
  v.carga(web, `http://127.0.0.1:${h.address().port}/`);
  await enWeb(v, 'http://127.0.0.1');
  ok('pero no una web donde no actúa', /permission is required/.test((await di('captura'))?.error));
  Z.toca(id, v.wc);
  ok('salvo que se use en ella', /^data:/.test((await di('captura'))?.r));
  v.carga(web, U + '/');
  await enWeb(v, U);
  ok('y al irse a otra, ya no', !require(A + '/extensions/api.js').tocada(id, v.wc));

  const dos = v.nueva(U + '/dos');
  await enWeb(v, U + '/dos');
  ok('mueve una pestaña', (await di('mueve', dos.vista.webContents.id)) === 0 && v.pestanas[0] === dos);
  v.cierra(dos);
  ok('sabe si ya tiene permiso', String(await di('permisos')) === 'true,false');

  const m = await di('menu');
  const menu = {
    x: 5,
    y: 5,
    pageURL: U + '/',
    linkURL: '',
    srcURL: '',
    selectionText: '',
    mediaType: 'none',
    frameURL: '',
  };
  await hasta(() => v.wc?.getURL() === U + '/');
  ok(
    'cambia su menú',
    Z.menu(v.wc, menu).some(x => x.label === 'Después'),
    m,
  );
  ok('y avisa si no está', /Cannot find menu item/.test(m?.error), m);

  const d = await di('descarga', U + '/archivo');
  ok(
    'descarga con el nombre que quiere',
    d?.estado === 'complete' && path.basename(d.d.filename) === 'con nombre.txt',
    d,
  );
  ok('y el archivo está', d?.d && fs.readFileSync(d.d.filename, 'utf8') === 'hola', d);
  ok('pero no archivos del equipo', /Invalid URL/.test(d?.archivo?.error), d);

  const antes = v.pestanas.length + otra.pestanas.length;
  const s = await di('entra', U + '/entra?a=');
  ok('entrar con una cuenta', s?.r === `https://${id}.chromiumapp.org/vuelta?code=7`, s);
  ok('y cierra la pestaña que abrió', await hasta(() => v.pestanas.length + otra.pestanas.length === antes));

  v.elige(web);
  const tecla = (keyCode, ...modifiers) => {
    for (const type of ['keyDown', 'keyUp']) v.wc.sendInputEvent({ type, keyCode, modifiers });
  };
  tecla('K', 'alt', 'shift');
  const te = await hasta(async () => {
    const r = await di('teclas');
    return r?.teclas.length && r;
  });
  ok('su atajo de teclado', String(te?.teclas[0]) === 'marca,' + U + '/', te);
  ok('y sabe cuál es', te?.todas.find(x => x.name === 'marca')?.shortcut === 'Alt+Shift+K', te);
  const cuantas = v.pestanas.length;
  tecla('T', 'control');
  ok('los de Ruster van antes', await hasta(() => v.pestanas.length === cuantas + 1));
  v.cierra(v.actual);
  v.elige(web);
  ok('y a ella no le llegan', (await di('teclas'))?.teclas.length === 1);

  // Una que quita anuncios no se instala, venga de donde venga.
  const nueva = m => {
    const dir = fs.mkdtempSync(path.join(process.env.DATA_DIR, 'quita-'));
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ manifest_version: 3, version: '1', ...m }));
    return dir;
  };
  const q = await Z.deCarpeta(nueva({ name: 'Super Ad Blocker', permissions: ['declarativeNetRequest'] }), {
    v,
    p: v.actual,
  });
  ok('la que quita anuncios se rechaza, y dice por qué', /Ruster ya quita los anuncios con su escudo/.test(q), q);
  ok('sin preguntar ni dejar nada', !v.actual.pedidos.length && Z.lista().length === 1);

  await di('panel');
  const ancho = v.zona().width;
  v.elige(web);
  v.pulsaExtension(id, { der: 700 });
  const l = await hasta(
    () => v.panelExtension?.wc.getURL().endsWith('/panel.html') && !v.panelExtension.wc.isLoading() && v.panelExtension,
  );
  ok('el panel lateral, al pulsar su icono', !!l);
  ok(
    'le deja sitio la página',
    v.zona().width < ancho && v.wc.getOwnerBrowserWindow && web.vista.getBounds().width === v.zona().width,
  );
  ok(
    'con su nombre',
    (await hasta(() => l.cabeza.webContents.executeJavaScript('document.body.innerText.trim()'))) ===
      'De prueba (funciones)',
  );
  if (process.env.FOTO) {
    await dor(500);
    fs.writeFileSync(process.env.FOTO + '-panel.png', (await l.wc.capturePage()).toPNG());
    fs.writeFileSync(process.env.FOTO + '-cabeza.png', (await l.cabeza.webContents.capturePage()).toPNG());
  }
  const cx = await di('contextos');
  ok('cuenta como panel', cx?.tipos?.includes('SIDE_PANEL'), cx);
  await l.cabeza.webContents.executeJavaScript('document.getElementById("cierra").click()');
  ok('su aspa lo cierra', await hasta(() => !v.panelExtension && v.zona().width === ancho));
  v.pulsaExtension(id, { der: 700 });
  await hasta(() => v.panelExtension);
  v.panelClaude();
  ok('el de Claude ocupa su sitio', !v.panelExtension && !!v.claude);
  v.panelClaude();
  v.pulsaExtension(id, { der: 700 });
  await hasta(() => v.panelExtension);
  await Z.quita(id);
  ok('quitada, se cierra su panel', !v.panelExtension);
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
