// Abrir Ruster con la VPN ya encendida: lo que el motor pide por su cuenta al arrancar (Widevine, diccionarios) tampoco sale por la conexión
// normal. Tor no llega a bajarse: se le pone un proxy que no existe.
require('fs').writeFileSync(
  process.env.DATA_DIR + '/datos.json',
  JSON.stringify({
    vpn: 'dk',
    vpnUltimo: 'dk',
    proxy: { modo: 'manual', tipo: 'socks5', host: '127.0.0.1', puerto: 1 },
  }),
);
require('./harness')(async ({ R, ok, hasta }) => {
  const motor = () => R(({ app }) => app.resolveProxy('https://update.googleapis.com/')),
    puerta = await R(({ app }) => app.commandLine.getSwitchValue('proxy-server'));
  ok(
    'desde el principio, el motor sale por una puerta de Ruster',
    /^socks5:\/\/127\.0\.0\.1:\d{4,}$/.test(puerta),
    puerta,
  );
  ok('y nunca directo', /^SOCKS5 127\.0\.0\.1:\d+$/.test(await motor()), await motor());
  ok(
    'la sesión que baja Tor no pide diccionarios',
    await R(async ({ session }) => {
      await process.mainModule.require(process.env.APP + '/network/proxy.js').directa();
      return !session.fromPartition('sin-vpn').getSpellCheckerLanguages().length;
    }),
  );

  // La VPN tarda, y mientras tanto alguien llama a la puerta.
  await R(() => {
    const r = process.mainModule.require,
      net = r('net'),
      { EventEmitter } = r('events');
    R.N = r(process.env.APP + '/network/vpn.js');
    R.llega = [];
    R.N.mandos.abre = async (_, __, { nace }) => {
      const p = new EventEmitter(),
        s = net.createServer(c => {
          c.on('error', () => {});
          c.on('data', b => {
            R.llega.push(b.toString('latin1'));
            c.write('vuelve');
          });
        });
      p.kill = () => {
        s.close();
        p.emit('exit');
      };
      nace(p);
      await new Promise(z => setTimeout(z, 1200));
      await new Promise(z => s.listen(0, '127.0.0.1', z));
      R.socks = s.address().port;
      return { proceso: p, socks: R.socks };
    };
    R.N.reinicia();
  });
  await R((_, puerto) => {
    const c = process.mainModule.require('net').connect(puerto, '127.0.0.1', () => c.write('hola'));
    c.on('data', b => (R.vuelve = String(b)));
    c.on('error', () => (R.vuelve = 'cortada'));
  }, +new URL(puerta).port);
  ok('mientras conecta, espera', !(await R(() => R.vuelve || R.llega.length)));
  ok(
    'y al conectar, pasa por la VPN',
    (await hasta(() => R(() => R.vuelve === 'vuelve'))) && (await R(() => R.llega[0] === 'hola')),
    await R(() => [R.vuelve, R.llega]),
  );
  ok(
    'ya conectada, va por ella sin la puerta',
    await hasta(async () => (await motor()).endsWith(':' + (await R(() => R.socks)))),
    await motor(),
  );
  await R(() => R.N.pon(''));
  ok(
    'al apagarla, vuelve al proxy de Ajustes',
    await hasta(async () => (await motor()) === 'SOCKS5 127.0.0.1:1'),
    await motor(),
  );
});
