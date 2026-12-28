// Las versiones nuevas, contra un servidor de aquí que hace de GitHub: nunca se le pregunta al de verdad.
const http = require('http'),
  crypto = require('crypto');
/// Una clave de usar y tirar, y un «instalador» que no lo es: aquí no se ejecuta nada.
const par = crypto.generateKeyPairSync('ed25519'),
  CLAVE = par.publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
  DEB = crypto.randomBytes(3e6),
  NOMBRE = 'Ruster-0.10.0-Linux.deb',
  NO_ES = /No se ha podido comprobar que esta versión sea de Ruster/;
require('./harness')(async ({ R, ok, dor, hasta, pag, panel, tam, foto, mira, va, TAMS }) => {
  let lista = [],
    estado = 200,
    baja = 'bien'; // O «lenta», «cortada», «cambiada», «otra-firma», «otra-version», «sin-firma».
  let bajados = 0;
  const pedidas = [],
    s = http.createServer((q, r) => {
      pedidas.push({ url: q.url, cookie: q.headers.cookie });
      if (q.url.startsWith('/api')) {
        r.writeHead(estado, { 'content-type': 'application/json', 'set-cookie': 'espia=1' });
        return r.end(JSON.stringify(lista));
      }
      const f = q.url.split('/download/v0.10.0/')[1];
      if (f?.startsWith('update.json')) {
        if (baja === 'sin-firma') return r.writeHead(404).end();
        const b = Buffer.from(
          JSON.stringify({
            version: baja === 'otra-version' ? '0.9.0' : '0.10.0',
            archivos: [
              { nombre: NOMBRE, tam: DEB.length, sha256: crypto.createHash('sha256').update(DEB).digest('hex') },
            ],
          }),
        );
        if (f === 'update.json') return r.end(b);
        const k = baja === 'otra-firma' ? crypto.generateKeyPairSync('ed25519').privateKey : par.privateKey;
        return r.end(crypto.sign(null, b, k).toString('base64') + '\n');
      }
      if (f === NOMBRE) {
        // Como GitHub, que manda a otra dirección.
        r.writeHead(302, { location: '/archivo' });
        return r.end();
      }
      if (q.url === '/archivo') {
        bajados++;
        r.writeHead(200, { 'content-length': DEB.length });
        if (baja === 'cambiada') return r.end(Buffer.concat([DEB.subarray(1), Buffer.from('x')]));
        if (!['lenta', 'cortada'].includes(baja)) return r.end(DEB);
        r.write(DEB.subarray(0, 1e6));
        if (baja === 'cortada') setTimeout(() => r.destroy(), 300);
        return;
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
    Object.assign(N.CONF, {
      api: G + '/api/releases',
      web: G + '/releases',
      version: '0.6.0',
      edicion: 'Linux.deb',
      publicas: [],
      modo: 'linux',
    });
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

  // Sin clave, que es como está el repositorio, no baja nada: «Descargar» abre su página en otra pestaña.
  ok('se dice cómo ponerla', await dice(/Descargar el instalador/));
  await R(() => R.N.baja());
  ok('y no la baja aunque se le pida', !pedidas.some(x => /download/.test(x.url)));
  await p.click('button:has-text("Descargar")');
  ok('abre su página', await pag(G + '/releases/tag/v0.10.0'));

  // Bajarla, con una clave puesta.
  await R((_, k) => {
    R.N.CONF.publicas = process.mainModule.require(process.env.APP + '/updates/manifest.js').claves(k);
    const v = [...R.V.ventanas][0];
    v.abreInterna('ruster://ajustes/');
    v.wc.reload();
  }, CLAVE);
  const hay = () =>
    R(() => {
      const fs = process.mainModule.require('fs'),
        d = process.env.DATA_DIR + '/actualizacion';
      return fs.existsSync(d) ? fs.readdirSync(d) : [];
    });
  for (const [m, t] of [
    ['sin-firma', NO_ES],
    ['otra-firma', NO_ES],
    ['otra-version', NO_ES],
  ]) {
    baja = m;
    await p.click('button:text-is("Instalar"), button:has-text("Reintentar")');
    ok(m + ', se explica', await dice(t));
    ok(m + ', no baja nada', !bajados && !(await hay()).length);
  }
  await R(() => {
    const B = process.mainModule.require(process.env.APP + '/updates/download.js');
    R.cabe = B.cabe;
    B.cabe = async () => false;
  });
  baja = 'bien';
  await p.click('button:has-text("Reintentar")');
  ok('sin sitio, se explica', await dice(/No queda sitio en el disco/));
  ok('sin sitio, no baja nada', !bajados && !(await hay()).length);
  await R(() => (process.mainModule.require(process.env.APP + '/updates/download.js').cabe = R.cabe));
  for (const [m, t] of [
    ['cambiada', /no es el que publicó Ruster/],
    ['cortada', /La descarga se ha cortado/],
  ]) {
    baja = m;
    await p.click('button:has-text("Reintentar")');
    ok(m + ', se explica', await dice(t));
    ok(m + ', no queda nada', !(await hay()).length, await hay());
  }
  baja = 'lenta';
  await p.click('button:has-text("Reintentar")');
  ok('se ve cuánto lleva', await dice(/Bajando: 1 de 3 MB/));
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('bajando ' + w, p);
  }
  await tam(1200, 860);
  foto('bajando');
  await p.click('button:has-text("Cancelar")');
  ok('se cancela', await hasta(async () => p.locator('button:text-is("Instalar")').isVisible()));
  ok('cancelada, no queda nada', !(await hay()).length);
  baja = 'bien';
  await p.click('button:text-is("Instalar")');
  ok('bajada y comprobada', await dice(/Ruster 0\.10\.0 está lista/));
  ok('está en su carpeta', (await hay()).join() === NOMBRE);
  for (const [w, h] of TAMS) {
    await tam(w, h);
    await mira('bajada ' + w, p);
  }
  await tam(1200, 860);
  foto('bajada');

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
  ok(
    'avisa',
    await hasta(async () =>
      /¡Nueva versión!\s+Ya está Ruster 0\.10\.0\. ¿Quieres instalarla\?/.test(await panel.innerText('body')),
    ),
  );
  await dor(300);
  await mira('aviso', panel);
  foto('aviso');
  await panel.click('button:has-text("Ahora no")');
  ok('«Ahora no» lo quita', await hasta(() => R(() => ![...R.V.ventanas][0].abierto)));
  await R(() => {
    R.N.guardado().avisada = '';
    R.N.avisa();
  });
  await panel.click('text=Ver las novedades');
  ok('lleva a Acerca de', await hasta(() => R(() => [...R.V.ventanas][0].actual.url === 'ruster://ajustes/#acerca')));
  await R(() => R.N.avisa());
  ok('una sola vez', (await R(() => [...R.V.ventanas][0].abierto)) === null);

  // Con el interruptor apagado no pregunta; encendido, sí.
  p = await pag('ruster://ajustes/#acerca');
  const n = pedidas.length,
    solas = p.locator('.f:has-text("Buscar actualizaciones automáticamente") input');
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

  // Instalar. De verdad no se instala nada: se apunta lo que se habría instalado.
  const poner = () => p.click('button:has-text("Reiniciar y actualizar")'),
    sale = () => R(() => R.sale);
  await R(() => {
    R.puesto = [];
    R.sale = 0;
    R.S = process.mainModule.require(process.env.APP + '/windows/shared.js');
    R.S.Ventana.salir = () => R.sale++;
    R.N.CONF.prepara = async (modo, ruta, a) => {
      if (R.sinClave) throw Object.assign(Error('x'), { para: 'No se ha instalado: hacía falta tu contraseña.' });
      R.puesto.push([modo, ruta, a.tam]);
      return () => {};
    };
    R.sinClave = true;
  });
  await poner();
  ok('sin contraseña, se dice', await dice(/hacía falta tu contraseña/));
  ok('y no se cierra', !(await sale()));
  foto('sin-clave');
  // Si el archivo cambia mientras espera, no se instala.
  await R(() => {
    const fs = process.mainModule.require('fs'),
      d = process.env.DATA_DIR + '/actualizacion/';
    fs.appendFileSync(d + fs.readdirSync(d)[0], 'x');
    R.sinClave = false;
  });
  await poner();
  ok('cambiado después, no se instala', await dice(/ha cambiado desde que se bajó/));
  ok('y se borra', !(await R(() => R.puesto.length)) && !(await hay()).length);
  // Otra vez, mirando otra cosa: al acabar pregunta.
  await R((_, u) => [...R.V.ventanas][0].nueva(u), G + '/releases/una');
  await pag(G + '/releases/una');
  await R(() => {
    [...R.V.ventanas][0].w.focus();
    return R.N.baja();
  });
  ok('al acabar, pregunta', await hasta(async () => /0\.10\.0 está lista/.test(await panel.innerText('body'))));
  await dor(300);
  await mira('lista', panel);
  foto('lista');
  ok('sin instalar nada por su cuenta', !(await R(() => R.puesto.length)));
  // Con una ventana privada abierta se avisa de que no vuelve.
  await R(() => {
    R.V.privada();
  });
  await dor(1000);
  const antes = await R(() => R.dialogos.length);
  await panel.click('button:has-text("Reiniciar y actualizar")');
  ok(
    'avisa de lo que se pierde',
    await hasta(() => R((_, n) => R.dialogos.slice(n).some(x => /Reiniciar Ruster ahora/.test(x)), antes)),
  );
  ok('instala el comprobado y se cierra', await hasta(async () => (await sale()) === 1));
  const x = await R(() => ({ p: R.puesto, g: R.N.guardado().poniendo, s: R.D.datos().sesion }));
  ok('es ese', x.p.length === 1 && x.p[0][0] === 'linux' && x.p[0][2] === DEB.length, x.p);
  ok(
    'con las pestañas apuntadas',
    x.g?.version === '0.10.0' && x.s.some(v => v.pestanas.some(y => /releases\/una/.test(y.url))),
    x,
  );
  await R(() => R.N.seQueda());
  ok(
    'si una página no se cierra, se deshace',
    await R(() => R.N.estado().paso === 'lista' && !R.N.guardado().poniendo),
  );

  // Al volver a abrirse, vuelven las pestañas y se dice cómo ha ido.
  const vuelve = v =>
    R((_, v) => {
      [...R.V.ventanas][0].cierraPanel();
      R.N.CONF.version = v;
      R.N.guardado().poniendo = { version: '0.10.0', t: Date.now() };
      const r = R.N.vuelve();
      R.N.cuentaComoHaIdo();
      return r && !R.N.vuelve();
    }, v);
  ok('vuelven las pestañas', await vuelve('0.6.0'));
  ok(
    'si ha fallado, se dice',
    await hasta(async () => /No se ha podido actualizar/.test(await panel.innerText('body'))),
  );
  await vuelve('0.10.0');
  ok(
    'si ha ido bien, también',
    await hasta(async () => /actualizado a la 0\.10\.0/.test(await panel.innerText('body'))),
  );
  ok('y se borra el instalador', !(await hay()).length);
  // Tras actualizar, lo que había apuntado ya no es nuevo.
  await R(() => (R.N.CONF.version = '0.10.0'));
  ok('ya puesta, no sale', (await R(() => R.N.nueva())) === null);
  s.closeAllConnections();
  s.close();
});
