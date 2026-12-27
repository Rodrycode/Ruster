'use strict';
// Lo que el motor baja por su cuenta, como Widevine, no es de ninguna sesión y no le afecta su proxy: con la VPN encendida salía por la
// conexión normal. Lo primero que pide es nada más arrancar, antes de que haya VPN, y si le falla no lo repite hasta horas después. Por eso
// se le da una puerta que lo hace esperar; en cuanto conecta, proxy.js le da la VPN misma.
const { app } = require('electron'),
  net = require('net'),
  V = require('./vpn');
/// Hay que llamarla antes de que el motor esté listo: después ya ha salido.
function espera() {
  if (!V.activa()) return;
  const s = net.createServer({ pauseOnConnect: true }, async c => {
    c.on('error', () => {});
    try {
      await V.listo();
      const d = net.connect(+new URL(V.direccion()).port, '127.0.0.1');
      d.on('error', () => c.destroy());
      c.on('close', () => d.destroy());
      c.pipe(d).pipe(c);
    } catch {
      c.destroy();
    }
  });
  // Si no se puede abrir la puerta, a ningún sitio.
  const pon = puerto => app.commandLine.appendSwitch('proxy-server', `socks5://127.0.0.1:${puerto}`);
  pon(1);
  s.on('error', () => {});
  s.listen(0, '127.0.0.1', () => app.isReady() || pon(s.address().port));
  s.unref();
}
module.exports = { espera };
