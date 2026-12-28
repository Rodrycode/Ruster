// Enviar un vídeo a la tele, con una de mentira en 127.0.0.1. No se busca nada en la red de verdad: el destino se cambia antes de empezar.
const fs = require('fs'),
  http = require('http'),
  path = require('path'),
  { receptor } = (require('../unit/fake-electron'), require('../fixtures/cast-receiver.js'));
require('./harness')(async ({ R, ok, dor, hasta, panel, foto, mira, caja, va }) => {
  const r = await receptor(process.env.DATA_DIR, { fn: 'Tele del salón', md: 'Chromecast Ultra' }),
    mp4 = fs.readFileSync(path.join(__dirname, '../fixtures/short.mp4'));
  await R((_, udp) => {
    const r = process.mainModule.require;
    R.C = r(process.env.APP + '/network/cast.js');
    R.N = r(process.env.APP + '/network/vpn.js');
    Object.assign(R.C.mandos, {
      destino: '127.0.0.1',
      puerto: udp,
      redes: () => ['127.0.0.1'],
      vale: ip => ip === '127.0.0.1',
      busca: 900,
      espera: 3000,
      deAqui: true,
    });
  }, r.udp);
  const s = http
    .createServer((q, w) => {
      if (/\.mp4$/.test(q.url)) {
        const [, a = 0] = /bytes=(\d+)-/.exec(q.headers.range || '') || [];
        w.writeHead(206, {
          'content-type': 'video/mp4',
          'accept-ranges': 'bytes',
          'content-range': `bytes ${a}-${mp4.length - 1}/${mp4.length}`,
        });
        return w.end(mp4.subarray(+a));
      }
      w.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      const v = '<video muted autoplay loop width=480 height=270 src=/';
      w.end(
        '<!doctype html><title>Película</title>' +
          {
            '/uno': v + 'v.mp4></video>',
            '/dos': v + 'v.mp4 title="La buena"></video>' + v + 'w.mp4 title="La otra"></video>',
          }[q.url] || '<title>Nada</title><h1>Nada</h1>',
      );
    })
    .listen(0, '127.0.0.1');
  await new Promise(z => s.once('listening', z));
  const S = `http://localhost:${s.address().port}`,
    menu = f =>
      R((_, f) => {
        const v = [...R.V.ventanas][0];
        v.menuCerrado = 0;
        v.menuPrincipal();
        const x = v.menu.find(x => /tele/.test(x.texto || ''));
        v.cierraPanel();
        if (f) x?.hacer();
        return x?.texto || '';
      }, f),
    texto = () => panel.innerText('#c'),
    dice = (t, ms) => hasta(async () => (await texto()).includes(t), ms),
    boton = t => panel.locator(`button:text-is("${t}")`),
    pide = t => r.recibido.filter(x => x.type === t);

  await va(S + '/');
  await dor(500);
  ok('sin vídeo no sale en el menú', (await menu()) === '', await menu());
  let p = await va(S + '/uno');
  ok('con un vídeo, sí', await hasta(async () => /Enviar el vídeo a la tele/.test(await menu())), await menu());
  ok('sin pulsar no se busca nada', r.preguntas === 0);
  await menu(true);
  ok('encuentra la tele', await dice('Tele del salón'), await texto());
  await hasta(async () => !/Buscando/.test(await texto()));
  await caja('tele');
  await mira('tele', panel);
  foto('lista');
  await boton('Buscar otra vez').waitFor();
  await panel.locator('button.fi').click();
  ok('se pone en la tele', await dice('En «Tele del salón»', 6000), await texto());
  const c = pide('LOAD')[0]?.media || {};
  ok(
    'con su dirección y su nombre',
    c.contentId === S + '/v.mp4' && c.contentType === 'video/mp4' && /Película/.test(c.metadata.title),
    c,
  );
  ok('en la página se para', await hasta(() => p.evaluate(() => document.querySelector('video').paused)));
  await caja('mandos');
  await mira('mandos', panel);
  foto('mandos');
  await boton('Pausar').click();
  ok('se pausa', await hasta(async () => pide('PAUSE').length === 1 && (await boton('Seguir').isVisible())));
  await panel.getByLabel('Por dónde va').fill('60');
  ok('se mueve', await hasta(() => pide('SEEK').some(x => x.currentTime === 60)), pide('SEEK'));
  await R(() => [...R.V.ventanas][0].cierraPanel());
  ok('el menú la recuerda', /Lo que hay en la tele/.test(await menu()));
  await menu(true);
  await dice('En «Tele del salón»');
  await boton('Parar').click();
  ok('se para', await hasta(() => pide('STOP').length === 1));
  ok('y se olvida', await hasta(async () => /Enviar el vídeo/.test(await menu())));

  await va(S + '/dos');
  await hasta(async () => /Enviar/.test(await menu()));
  await dor(500);
  await menu(true);
  await dice('Tele del salón');
  await panel.getByLabel('Qué vídeo').selectOption({ label: 'La otra' });
  await dor(1200);
  foto('elegir');
  await panel.locator('button.fi').click();
  await dice('En «Tele del salón»', 6000);
  ok('con varios se elige', pide('LOAD')[1]?.media.contentId === S + '/w.mp4', pide('LOAD')[1]);
  r.corta();
  ok(
    'si se corta, lo dice',
    await hasta(() => R(() => /cerrado la conexión/.test([...R.V.ventanas][0].abierto?.datos.texto || ''))),
  );

  r.op.noPuede = true;
  await dor(300);
  await R(() => ([...R.V.ventanas][0].abierto = null));
  await menu(true);
  await dice('Tele del salón');
  await panel.locator('button.fi').click();
  ok('si la tele no puede, lo dice', await dice('no ha podido abrir ese vídeo', 6000), await texto());
  foto('mal');
  r.op.noPuede = false;
  r.op.nadie = true;
  await boton('Buscar otra vez').click();
  ok('si no hay ninguna, también', await dice('No se ha encontrado ninguna'), await texto());
  await boton('Cancelar').click();

  // Con VPN: antes de tocar la red se avisa.
  r.op.nadie = false;
  await R(() => {
    R.antes = R.N.activa;
    R.N.activa = () => true;
  });
  const antes = r.preguntas;
  await menu(true);
  ok('con VPN avisa', await dice('no usa tu VPN'), await texto());
  await dor(500);
  ok('y mientras no busca', r.preguntas === antes);
  await caja('aviso');
  await mira('aviso', panel);
  foto('vpn');
  await boton('Buscar teles').click();
  ok('si se acepta, busca', (await dice('Tele del salón')) && r.preguntas > antes);
  await boton('Cancelar').click();
  await R(() => (R.N.activa = R.antes));

  await dor(600);
  const n = r.preguntas;
  ok(
    'con Tor, nunca',
    await R(async (_, u) => {
      R.V.conTor?.(u);
      const v = [...R.V.ventanas].find(v => v.tor);
      process.mainModule.require(process.env.APP + '/windows/tv.js').abre(v, u);
      const t = v.abierto?.datos.texto;
      await new Promise(s => setTimeout(s, 500));
      v.w.close();
      return /Con Tor no se puede/.test(t);
    }, S + '/v.mp4'),
  );
  ok('ni busca', r.preguntas === n);
  r.cierra();
  s.closeAllConnections();
  s.close();
});
