// Las descargas: el panel, archivos, listas de enlaces, torrents (con quien lo comparte y su tracker aquí mismo) y lo que queda al volver a abrir.
const fs = require('fs'),
  http = require('http'),
  { WebTorrent } = require(process.env.APP + '/downloads/webtorrent.js');
require('./harness')(async ({ a, R, ok, dor, hasta, pag, barra, panel, tam, foto, mira, caja, va, TAMS }) => {
  const M = __dirname + '/../fixtures/',
    N = process.env.DATA_DIR + '/bajadas/',
    K = process.env.DATA_DIR + '/comparte/',
    num = n => {
      const b = Buffer.alloc(n);
      for (let i = 0; i < n; i += 4) b.writeUInt32LE((i * 2654435761) >>> 0, i % (n - 3));
      return b;
    };
  fs.mkdirSync(K + 'Varios/dentro', { recursive: true });
  fs.mkdirSync(N, { recursive: true });
  fs.writeFileSync(K + 'Varios/uno.bin', num(3e6));
  fs.writeFileSync(K + 'Varios/dentro/dos.bin', num(2e6));
  fs.writeFileSync(K + 'Varios/léeme.txt', 'hola');
  fs.writeFileSync(K + 'Suelto de prueba.iso', num(6e6));
  // Un tracker mínimo: apunta a quien comparte. Y una web con los .torrent, los magnet y los vídeos.
  let puertoT = 0;
  const T = {},
    visto = [];
  let lento = null;
  const bi = b => Buffer.concat([Buffer.from(b.length + ':'), b]);
  const s = http.createServer((q, r) => {
    const u = decodeURI(q.url.split('?')[0]);
    if (u === '/announce') {
      const p = Buffer.from([127, 0, 0, 1, puertoT >> 8, puertoT & 255]);
      return r.end(Buffer.concat([Buffer.from('d8:intervali1e5:peers'), bi(p), Buffer.from('e')]));
    }
    if (T[u]) {
      r.writeHead(200, {
        'content-type': 'application/x-bittorrent',
        'content-disposition': 'attachment; filename="x.torrent"',
      });
      return r.end(T[u]);
    }
    if (u === '/web') {
      r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return r.end(
        `<title>Torrents</title><h1>Torrents</h1><a id=t href="/varios.torrent">varios</a> <a id=m href="${T.magnet}">magnet</a> <a id=w target=_blank href="${T.magnet}">magnet aparte</a> <a id=z href="/cosa.zip">zip</a> <a id=l href="/lento.zip">lento</a>`,
      );
    }
    if (u === '/lento.zip') {
      r.writeHead(200, {
        'content-type': 'application/zip',
        'content-disposition': 'attachment',
        'content-length': 8e6,
      });
      r.write(Buffer.alloc(3e6));
      lento = r;
      return;
    }
    if (/^\/cosa\w*\.(zip|pdf)$/.test(u)) {
      r.writeHead(200, { 'content-type': 'application/zip', 'content-disposition': 'attachment' });
      return r.end(Buffer.alloc(4e5));
    }
    const f = { '/uno.mp4': 'short.mp4', '/dos.mp4': 'short.mp4', '/tres.mp3': 'tone.mp3', '/cuatro.mp4': 'short.mp4' }[
      u
    ];
    if (f) {
      visto.push(u);
      const b = fs.readFileSync(M + f),
        g = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
      if (g) {
        const i = +g[1],
          j = g[2] ? +g[2] : b.length - 1;
        r.writeHead(206, {
          'content-type': /3$/.test(f) ? 'audio/mpeg' : 'video/mp4',
          'content-range': `bytes ${i}-${j}/${b.length}`,
          'content-length': j - i + 1,
          'accept-ranges': 'bytes',
        });
        return r.end(b.subarray(i, j + 1));
      }
      r.writeHead(200, {
        'content-type': /3$/.test(f) ? 'audio/mpeg' : 'video/mp4',
        'content-length': b.length,
        'accept-ranges': 'bytes',
      });
      return r.end(b);
    }
    r.writeHead(404);
    r.end('no');
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const S = `http://localhost:${s.address().port}`;
  const semilla = new WebTorrent({ dht: false, lsd: false, natUpnp: false, natPmp: false, uploadLimit: 1.2e6 });
  semilla.on('error', e => console.log('· semilla', e.message));
  const siembra = f =>
    new Promise(z => semilla.seed(K + f, { announce: [S + '/announce'], private: true, name: f }, t => z(t)));
  const t1 = await siembra('Varios'),
    t2 = await siembra('Suelto de prueba.iso');
  puertoT = semilla.torrentPort;
  T['/varios.torrent'] = Buffer.from(t1.torrentFile);
  T['/suelto.torrent'] = Buffer.from(t2.torrentFile);
  T.magnet = `magnet:?xt=urn:btih:${t2.infoHash}&dn=Suelto%20de%20prueba.iso&tr=${encodeURIComponent(S + '/announce')}&x.pe=127.0.0.1:${puertoT}`;
  const tipo = () => R(() => [...R.V.ventanas][0].enPanel?.tipo),
    lis = () =>
      R(() => {
        const v = [...R.V.ventanas][0],
          G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
        return G.lista(v);
      }),
    igual = (x, y) => fs.existsSync(x) && fs.readFileSync(x).equals(fs.readFileSync(y)),
    cierra = () => R(() => [...R.V.ventanas][0].cierraPanel()).then(() => dor(250));
  const vistas = async n => {
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await dor(250);
      await mira(n + ' ' + w, panel);
      await caja(n + ' ' + w);
      foto(n + '-' + w);
    }
    await tam(1200, 860);
  };

  if (process.env.PART !== 'torrents') {
    // 1. Vacío y archivos corrientes.
    await tam(1200, 860);
    await barra.click('#bajar');
    await dor(400);
    ok('ancho 1,5 veces el de antes', (await panel.evaluate(() => document.querySelector('.k').offsetWidth)) === 540);
    await vistas('vacio');
    await cierra();
    let w = await va(S + '/web');
    await dor(300);
    await w.click('#z');
    ok('el panel sale solo', await hasta(async () => (await tipo()) === 'descargas'));
    ok('terminada', await hasta(async () => (await lis())[0]?.estado === 'completed'));
    await dor(400);
    ok(
      'se ve que ha terminado',
      /^Descargado · 400 kB/.test(await panel.locator('.de.bien small').first().innerText()) &&
        (await panel.locator('.de.bien .ic u svg').count()) === 1,
      await panel.locator('.des').innerText(),
    );
    foto('terminada');
    await panel.click('.de button:has-text("Carpeta")');
    ok(
      'abre la carpeta',
      (await hasta(() =>
        R(n => R.fuera.some(x => x[0] === 'showItemInFolder' && x[1].startsWith(n)), N).catch(() => 0),
      )) || (await R((_, n) => R.fuera.some(x => x[0] === 'showItemInFolder' && x[1].startsWith(n)), N)),
    );
    await panel.click('.de button:has-text("Abrir")');
    await dor(200);
    ok('abre el archivo', await R((_, n) => R.fuera.some(x => x[0] === 'openPath' && x[1].startsWith(n)), N));
    await w.click('#l');
    await dor(900);
    let l = await lis();
    ok(
      'la que está en marcha, arriba',
      l[0].estado === 'progressing' && /^37 % · 3,0 MB de 8,0 MB/.test(l[0].texto),
      l[0],
    );
    if (!(await tipo())) await barra.click('#bajar');
    await dor(300);
    await panel.click('.de.va button[title=Pausar]');
    await dor(400);
    ok('pausar', /^En pausa · 37 %/.test((await lis())[0].texto), (await lis())[0].texto);
    foto('pausada');
    {
      const e = await panel.$('.de.quieta');
      await R(() => process.mainModule.require(process.env.APP + '/downloads/downloads.js').avisa());
      await dor(500);
      ok('la fila no se rehace al avanzar', await e.evaluate(x => x.isConnected));
    }
    await panel.click('.de.quieta button[title=Seguir]');
    await dor(300);
    lento.end(Buffer.alloc(5e6));
    await cierra();
    ok('acabada con el panel cerrado', await hasta(async () => (await lis()).every(x => x.estado === 'completed')));
    await dor(400);
    ok(
      'el botón de la barra lo enseña',
      (await barra.evaluate(
        () => document.getElementById('bajar').classList.contains('hecho') && document.getElementById('ya').textContent,
      )) === '1',
    );
    foto('insignia');
    await R(() => [...R.V.ventanas][0].cierraPanel());
    await barra.click('#bajar');
    await dor(400);
    ok(
      'y al mirarlo se quita',
      await barra.evaluate(() => !document.getElementById('bajar').classList.contains('hecho')),
    );
    await cierra();

    // 2. Lista de enlaces.
    await barra.click('#bajar');
    await dor(300);
    await panel.click('button:has-text("Descargar lista")');
    ok('se abre la lista', await hasta(async () => (await tipo()) === 'lista'));
    await dor(300);
    ok(
      'de serie, audio a 320',
      (await panel.locator('.op [aria-pressed=true]').innerText()) === 'Audio MP3' &&
        (await panel.locator('.op select').inputValue()) === '320',
    );
    ok('sin enlaces no se puede', await panel.locator('.pi button.si').isDisabled());
    await vistas('lista vacia');
    const X = `mira estos:\n${S}/uno.mp4\n${S}/dos.mp4, y este (${S}/tres.mp3)\n${S}/uno.mp4\n${S}/cosa2.zip\n${S}/noesta.mp4\nhttp://\n${S}/suelto.torrent`;
    await panel.fill('textarea', X);
    await dor(500);
    ok(
      'cuenta lo que hay',
      (await panel.innerText('.dice')) === '4 enlaces · 1 archivo · 1 torrent · 1 repetido, fuera · 1 que no vale' &&
        (await panel.innerText('.pi button.si')) === 'Descargar 6',
      (await panel.innerText('.dice')) + ' | ' + (await panel.innerText('.pi button.si')),
    );
    await vistas('lista');
    await R(() => {
      [...R.V.ventanas][0].wc.focus();
    });
    await dor(400);
    ok('no se cierra al ir a la página a por otro enlace', (await tipo()) === 'lista');
    await panel.click('.pi button:has-text("Cancelar")');
    await dor(300);
    await barra.click('#bajar');
    await dor(300);
    await panel.click('button:has-text("Descargar lista")');
    await dor(500);
    ok('y lo escrito sigue ahí', (await panel.inputValue('textarea')) === X);
    await panel.click('.pi button.si');
    await hasta(async () => (await lis()).filter(x => x.estado === 'progressing').length >= 3, 3000);
    await dor(600);
    l = await lis();
    ok(
      'una fila para cada uno',
      ['uno', 'dos', 'tres', 'noesta'].every(n =>
        l.some(x => x.url === S + '/' + n + (n === 'tres' ? '.mp3' : '.mp4')),
      ),
      l.map(x => x.url),
    );
    ok('no más de tres a la vez', l.filter(x => x.medio && x.estado === 'progressing' && !x.espera).length <= 3);
    ok(
      'cuántas van',
      await hasta(() =>
        panel
          .locator('.todo span')
          .innerText()
          .then(t => /de \d/.test(t)),
      ),
      await panel.locator('.des').innerText(),
    );
    foto('en-masa');
    await vistas('en masa');
    ok(
      'acaban todas',
      await hasta(async () => (await lis()).every(x => x.estado !== 'progressing'), 60000),
      (await lis()).map(x => [x.nombre, x.texto]),
    );
    await dor(700);
    l = await lis();
    console.log('·', JSON.stringify(l.map(x => [x.nombre, x.tipo, x.estado, x.texto])));
    const m = fs.readdirSync(N);
    ok('en MP3', m.filter(f => /\.mp3$/.test(f)).length === 3 && !m.some(f => /\.mp4$/.test(f)), m);
    ok(
      'la que no existe lo dice y deja reintentar',
      l.some(x => /noesta/.test(x.url) && x.estado === 'interrupted' && x.otra && x.texto.length > 10),
    );
    ok('el .zip también', m.includes('cosa2.zip'));
    ok('y el torrent, idéntico', igual(N + 'Suelto de prueba.iso', K + 'Suelto de prueba.iso'));
    if ((await tipo()) !== 'descargas') {
      await barra.click('#bajar');
      await dor(400);
    }
    await vistas('acabadas');
    ok(
      'una descarga más, solo que pone Torrent',
      (await panel
        .locator('.de .li em')
        .evaluateAll(e => e.map(x => x.textContent).filter(Boolean))
        .then(e => e.join())) === 'Torrent',
    );
    await panel.click('.de.mal button[title="Probar otra vez"]');
    await dor(300);
    ok(
      'reintentar',
      (await lis()).some(x => /noesta/.test(x.url) && x.estado === 'progressing'),
    );
    await hasta(async () => (await lis()).every(x => x.estado !== 'progressing'), 30000);
    {
      const p = await R(() => {
        const B = process.mainModule.require(process.env.APP + '/downloads/media-download.js');
        return !!B;
      });
      ok(
        'bitrate de 320',
        p &&
          ['uno.mp3', 'dos.mp3'].every(x => {
            const r = require('child_process')
              .spawnSync('ffprobe', [
                '-v',
                'error',
                '-select_streams',
                'a',
                '-show_entries',
                'stream=bit_rate',
                '-of',
                'csv=p=0',
                N + x,
              ])
              .stdout.toString();
            return +r.split('\n')[0].replace(/\D/g, '') === 320000;
          }),
      );
    }
    await cierra();

    const p = await va('ruster://descargas/');
    await dor(500);
    ok('en su página, todas', (await p.locator('.de').count()) === (await lis()).length);
    for (const [w, h] of TAMS) {
      await tam(w, h);
      await mira('pagina ' + w, p);
      foto('pagina-' + w);
    }
    await tam(1200, 860);
    fs.rmSync(N + 'cosa2.zip');
    await dor(3200);
    await p.reload();
    await dor(500);
    ok('si se ha borrado, lo dice', /Ya no está en la carpeta/.test(await p.innerText('main')));
    await p.click('button:has-text("Vaciar la lista")');
    await dor(500);
    ok('vaciar', !(await lis()).length && fs.existsSync(N + 'cosa.zip'));
    // 5. De incógnito no queda nada.
    await R((_, u) => {
      R.V.privada(u);
    }, S + '/web');
    await dor(900);
    const q = a.windows().findLast(p => p.url() === S + '/web');
    await q.click('#z');
    await dor(900);
    ok(
      'la de incógnito no se apunta',
      await R(() => {
        const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
        return G.bajadas.length === 1 && !R.D.datos().descargas.length;
      }),
    );
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
    await dor(500);
    ok(
      'y al cerrarla se olvida',
      (await R(() => process.mainModule.require(process.env.APP + '/downloads/downloads.js').bajadas.length)) === 0,
    );
  } else {
    // 3. Torrents: desde un .torrent, eligiendo archivos y carpeta.
    let w = await va(S + '/web');
    await dor(300);
    await w.click('#t');
    ok('pregunta antes de bajar', await hasta(async () => (await tipo()) === 'torrent'));
    await dor(400);
    ok(
      'dice qué es y dónde va',
      /Varios/.test(await panel.innerText('.tor')) &&
        /5,0 MB · 3 de 3|5\.0 MB · 3 de 3/.test(await panel.innerText('.tor .dice')) &&
        /bajadas/.test(await panel.innerText('.dn')),
      await panel.innerText('.tor'),
    );
    ok('el .torrent no ensucia Descargas', !fs.readdirSync(N).some(f => /\.torrent$/.test(f)));
    await vistas('torrent');
    await panel.click('.pi button:has-text("Cancelar")');
    await dor(400);
    ok(
      'cancelar no deja nada',
      !(await lis()).some(x => x.nombre === 'Varios') && !fs.readdirSync(N).some(f => /^\.ruster/.test(f)),
    );
    await w.click('#t');
    await hasta(async () => (await tipo()) === 'torrent');
    await dor(300);
    const otra = process.env.DATA_DIR + '/otra carpeta';
    fs.mkdirSync(otra);
    await R(({ dialog }, d) => {
      R.antes = dialog.showOpenDialog;
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [d] });
    }, otra);
    await panel.click('.dn button');
    await dor(400);
    ok('se cambia la carpeta', /otra carpeta/.test(await panel.innerText('.dn')));
    await R(({ dialog }) => {
      dialog.showOpenDialog = R.antes;
    });
    await panel.locator('.lis label', { hasText: 'dos.bin' }).click();
    ok('sin uno', /2 de 3/.test(await panel.innerText('.tor .dice')));
    await panel.click('.pi button.si');
    ok('pasa a la lista', await hasta(async () => (await tipo()) === 'descargas'));
    ok(
      'acaba',
      await hasta(async () => (await lis()).some(x => x.nombre === 'Varios' && x.estado === 'completed'), 20000),
      await lis(),
    );
    await dor(300);
    ok(
      'lo elegido, en su carpeta e idéntico',
      igual(otra + '/Varios/uno.bin', K + 'Varios/uno.bin') &&
        igual(otra + '/Varios/léeme.txt', K + 'Varios/léeme.txt'),
    );
    ok(
      'lo no elegido, no',
      !fs.existsSync(otra + '/Varios/dentro') && fs.readdirSync(otra).join() === 'Varios',
      fs.readdirSync(otra),
    );
    await cierra();
    // Un magnet, en la misma pestaña y en otra; pausar, seguir y cancelar.
    const sitio = await w.evaluate(() =>
      Object.fromEntries(
        ['#m', '#w'].map(i => {
          const r = document.querySelector(i).getBoundingClientRect();
          return [i, [r.x + 5, r.y + 5]];
        }),
      ),
    );
    for (const id of ['#m', '#w']) {
      await w.mouse.click(...sitio[id]);
      await dor(400);
      ok(
        'la página no se queda cargando ' + id,
        await R(() => {
          const v = [...R.V.ventanas][0];
          return !v.actual.cargando && v.pestanas.length === 1;
        }),
      );
      ok(
        'magnet ' + id,
        await hasta(
          () =>
            panel
              .locator('.tor .dn')
              .count()
              .catch(() => 0),
          15000,
        ),
        await tipo(),
      );
      await dor(200);
      if (id === '#m') {
        foto('magnet');
        await cierra();
      }
    }
    ok(
      'un solo archivo, sin lista',
      (await panel.locator('.tor .lis').count()) === 0 && /6,0 MB|6\.0 MB/.test(await panel.innerText('.tor .dice')),
    );
    await panel.click('.pi button.si');
    const el = async () =>
      (await lis()).find(x => x.tipo === 'torrent' && /Suelto/.test(x.nombre) && x.estado !== 'completed');
    ok(
      'avanza',
      await hasta(async () => {
        const x = await el();
        return x?.recibido > 5e5 && / conexi/.test(x.texto);
      }, 15000),
      await el(),
    );
    foto('torrent-bajando');
    await panel.click('.de.va button[title=Pausar]');
    await dor(900);
    const p1 = await el();
    await dor(1200);
    const p2 = await el();
    ok('en pausa no avanza', p2.pausada && p1.recibido === p2.recibido && /^En pausa/.test(p2.texto), [p1, p2]);
    foto('torrent-pausa');
    await panel.click('.de.quieta button[title=Seguir]');
    ok('sigue por donde iba', await hasta(async () => (await el())?.recibido > p2.recibido, 10000), await el());
    // Con la VPN encendida se para en el acto, no deja seguirlo, y al quitarla sigue solo.
    await R(() => {
      R.N = process.mainModule.require(process.env.APP + '/network/vpn.js');
      R.N.mandos.abre = () => new Promise(() => {});
      return R.N.pon('dk');
    });
    ok('al encender la VPN, se para', await hasta(async () => /^En pausa por la VPN/.test((await el())?.texto)));
    const v1 = (await el()).recibido;
    foto('torrent-vpn');
    await panel.click('.de.quieta button[title=Seguir]');
    ok('y no deja seguir', await hasta(async () => /te descubrir/.test(await panel.innerText('body'))));
    foto('torrent-vpn-no');
    await dor(900);
    const v2 = await el();
    ok('ni un byte más', v2.pausada && v2.recibido === v1, [v1, v2]);
    ok(
      'sin conexiones con nadie',
      (await new Promise(z => semilla.torrents.length && z(semilla.torrents.reduce((n, t) => n + t.numPeers, 0)))) ===
        0,
    );
    await R(() => R.N.pon(''));
    ok('al quitarla, sigue solo', await hasta(async () => (await el())?.recibido > v1, 15000), await el());
    await R(() => {
      const v = [...R.V.ventanas][0];
      v.cierraPanel();
      process.mainModule.require(process.env.APP + '/downloads/downloads.js').ensena(v);
    });
    await hasta(() => panel.locator('.de.va').count());
    await R(() => process.mainModule.require(process.env.APP + '/storage/data.js').ya());
    ok('queda apuntado para la próxima vez', (await R(() => R.D.datos().torrents.length)) === 1);
    await panel.click('.de.va button[title=Cancelar]');
    await dor(900);
    ok(
      'cancelar lo borra todo',
      !fs.readdirSync(N).some(f => /^\.ruster/.test(f)) &&
        (await R(() => R.D.datos().torrents.length)) === 0 &&
        !fs.readdirSync(process.env.DATA_DIR + '/torrents').length,
      fs.readdirSync(N),
    );
    // Lo que no vale, y con Tor.
    await R((_, x) => {
      const v = [...R.V.ventanas][0],
        G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
      v.cierraPanel();
      G.torrent(v, process.mainModule.require('buffer').Buffer.from('d4:infod4:name3:abcee12345678901234567890'));
    });
    await dor(900);
    ok(
      'uno dañado lo dice',
      /dañado|no es válido/.test(await R(() => [...R.V.ventanas][0].enPanel?.datos?.texto || '')),
    );
    await cierra();
    await R((_, m) => {
      const v = [...R.V.ventanas][0],
        G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
      v.tor = true;
      G.torrent(v, m);
      v.tor = false;
    }, T.magnet);
    await dor(400);
    ok(
      'con Tor avisa y no lo abre',
      /van por Tor/.test(await R(() => [...R.V.ventanas][0].enPanel?.datos?.texto || '')) &&
        !(await lis()).some(x => x.tipo === 'torrent' && x.estado === 'progressing'),
      [await R(() => [...R.V.ventanas][0].enPanel?.datos), await lis()],
    );
    foto('torrent-tor');
    await cierra();

    // 4. Al volver a abrir: la lista sigue, y el torrent a medias continúa.
    await R((_, m) => {
      [...R.V.ventanas][0].ir(m);
    }, T.magnet);
    await hasta(() => panel.locator('.tor .dn').count(), 15000);
    await dor(200);
    await panel.click('.pi button.si');
    await hasta(async () => (await el())?.recibido > 2e6, 15000);
    const medio = await R(() => {
      const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js'),
        b = G.bajadas.find(b => b.hash && b.estado === 'progressing'),
        n = b.recibido;
      b.item.pause();
      return n;
    });
    await dor(1200);
    await R(() => {
      const G = process.mainModule.require(process.env.APP + '/downloads/downloads.js');
      R.D.datos().torrents[0].pausado = false;
      G.bajadas.length = 0;
      G.inicia({ abreCarpeta() {}, enfocada: () => [...R.V.ventanas][0] });
    });
    ok(
      'las acabadas siguen en la lista',
      await hasta(async () => (await lis()).filter(x => x.estado === 'completed').length >= 1),
    );
    ok('el torrent sigue desde donde iba', await hasta(async () => (await el())?.recibido >= medio * 0.8, 6000), [
      medio,
      await el(),
    ]);
    ok(
      'y termina idéntico',
      await hasta(() => igual(N + 'Suelto de prueba.iso', K + 'Suelto de prueba.iso'), 20000),
      fs.readdirSync(N),
    );
    await dor(500);
  }
  semilla.destroy();
  s.closeAllConnections();
  s.close();
});
