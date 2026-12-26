// Las versiones nuevas, contra un servidor de aquí que hace de GitHub: nunca se le pregunta al de verdad.
const http = require('http');
require('./harness')(async ({ R, ok, dor, hasta, pag, panel, tam, foto, mira, va, TAMS }) => {
  let lista = [],
    estado = 200;
  const pedidas = [],
    s = http.createServer((q, r) => {
      pedidas.push({ url: q.url, cookie: q.headers.cookie });
      if (q.url.startsWith('/api')) {
        r.writeHead(estado, { 'content-type': 'application/json', 'set-cookie': 'espia=1' });
        return r.end(JSON.stringify(lista));
      }
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      r.end('<title>Versión</title><h1>Una página de Releases</h1>');
    });
  await new Promise(x => s.listen(0, '127.0.0.1', x));
  const G = `http://localhost:${s.address().port}`,
    publicada = (v, x) => ({
      tag_name: 'v' + v,
      prerelease: true,
      published_at: '2026-12-20T10:00:00Z',
      body:
        '## Novedades\n* **Pestañas** más rápidas\n' + '* Otra cosa que se ha arreglado en esta versión\n'.repeat(20),
      assets: [{ name: `Ruster-${v}-Linux.deb` }],
      ...x,
    });
  await R((_, G) => {
    const N = (R.N = process.mainModule.require(process.env.APP + '/updates/updates.js'));
    Object.assign(N.CONF, { api: G + '/api/releases', web: G + '/releases', version: '0.6.0', edicion: 'Linux.deb' });
  }, G);

  await tam(1200, 860);
  let p = await va('ruster://ajustes/#acerca');
  const dice = (t, ms) => hasta(async () => t.test(await p.innerText('main')), ms),
    busca = () => p.click('button:has-text("Buscar actualizaciones")');
  ok('sin mirar todavía', await dice(/Todavía no se ha mirado/));
  ok('y no se ha preguntado solo', !pedidas.length, pedidas);

  lista = [publicada('0.6.0'), publicada('0.5.0')];
  await busca();
  ok('está al día', await dice(/Tienes la última versión[\s\S]*Última comprobación/));
  lista = [publicada('0.9.0'), publicada('0.10.0'), publicada('0.11.0', { draft: true })];
  await busca();
  ok('sale la más nueva', await dice(/Hay una versión nueva: Ruster 0\.10\.0/));
  ok('con sus novedades, sin marcas', await dice(/• Pestañas más rápidas/));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('acerca de ' + w, p);
    foto('nueva-' + w);
  }
  await tam(1200, 860);
  ok('sin cookies', pedidas.length === 2 && pedidas.every(x => !x.cookie), pedidas);

  // Si falla, se dice, y lo que ya se sabía sigue ahí.
  estado = 403;
  await busca();
  ok('GitHub no admite más', await dice(/no admite más consultas/));
  ok('sigue la que se encontró', await dice(/Ruster 0\.10\.0/));
  estado = 200;
  await R((_, u) => (R.N.CONF.api = u), 'http://localhost:1/');
  await busca();
  ok('sin conexión', await dice(/Comprueba la conexión/));
  await R((_, u) => (R.N.CONF.api = u), G + '/api/releases');

  // «Descargar» abre su página en otra pestaña.
  await p.click('button:has-text("Descargar")');
  ok('abre su página', await pag(G + '/releases/tag/v0.10.0'));

  // El aviso: una vez por versión, sin tapar otra cosa, y lleva a Ajustes.
  await R(() => {
    const v = [...R.V.ventanas][0];
    v.w.focus();
    v.nueva('ruster://inicio/');
    R.N.avisa();
  });
  await dor(500);
  ok('de la vista en Ajustes ya no avisa', (await R(() => [...R.V.ventanas][0].abierto)) === null);
  await R(() => {
    R.N.guardado().avisada = '';
    [...R.V.ventanas][0].abre('buscar');
    R.N.avisa();
  });
  ok('no tapa otra cosa', (await R(() => [...R.V.ventanas][0].abierto.tipo)) === 'buscar');
  await R(() => {
    [...R.V.ventanas][0].cierraPanel();
    R.N.avisa();
  });
  ok('avisa', await hasta(async () => /versión nueva de Ruster: la 0\.10\.0/.test(await panel.innerText('body'))));
  await dor(300);
  foto('aviso');
  await panel.click('button:has-text("Ver")');
  ok('lleva a Acerca de', await hasta(() => R(() => [...R.V.ventanas][0].actual.url === 'ruster://ajustes/#acerca')));
  await R(() => R.N.avisa());
  ok('una sola vez', (await R(() => [...R.V.ventanas][0].abierto)) === null);

  // Con el interruptor apagado no pregunta; encendido, sí.
  p = await pag('ruster://ajustes/#acerca');
  const n = pedidas.length,
    solas = p.locator('.f:has-text("Buscarlas solas") input');
  await solas.waitFor();
  await solas.click();
  ok('se apaga', await hasta(() => R(() => R.D.datos().versionesSolas === false)));
  await R(() => {
    Object.assign(R.N.guardado(), { mirado: 1, intento: 1 });
    R.N.vigila();
  });
  await dor(500);
  ok('apagado, no pregunta', pedidas.length === n);
  await solas.click();
  ok('se enciende', await hasta(() => R(() => R.D.datos().versionesSolas === true)));
  await R(() => R.N.vigila());
  ok('encendido y pasado un día, pregunta', await hasta(() => pedidas.length === n + 1));
  await R(() => R.N.vigila());
  await dor(300);
  ok('y no repite', pedidas.length === n + 1);
  // Tras actualizar, lo que había apuntado ya no es nuevo.
  await R(() => (R.N.CONF.version = '0.10.0'));
  ok('ya puesta, no sale', (await R(() => R.N.nueva())) === null);
  s.closeAllConnections();
  s.close();
});
