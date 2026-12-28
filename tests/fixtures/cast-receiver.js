'use strict';
// Una tele de mentira en 127.0.0.1: contesta a la búsqueda y habla Cast v2 como un Chromecast. Nunca sale a la red.
const dgram = require('node:dgram'),
  fs = require('node:fs'),
  path = require('node:path'),
  tls = require('node:tls'),
  { execFileSync } = require('node:child_process'),
  C = require('../../app/network/cast.js');
const nombre = t => Buffer.concat([...t.split('.').flatMap(x => [Buffer.from([Buffer.byteLength(x)]), Buffer.from(x)]), Buffer.from([0])]);
const registro = (n, tipo, d) => {
  const c = Buffer.alloc(10);
  c.writeUInt16BE(tipo, 0);
  c.writeUInt16BE(1, 2);
  c.writeUInt32BE(120, 4);
  c.writeUInt16BE(d.length, 8);
  return Buffer.concat([nombre(n), c, d]);
};
/// Lo que contesta un aparato a la búsqueda.
function respuesta({ id = 'abc123', fn = 'Salón', md = 'Chromecast', ip = '127.0.0.1', puerto }) {
  const yo = `Chromecast-${id}.${C.SERVICIO}`,
    srv = Buffer.alloc(6),
    cab = Buffer.from([0, 0, 0x84, 0, 0, 0, 0, 1, 0, 0, 0, 3]);
  srv.writeUInt16BE(puerto, 4);
  return Buffer.concat([
    cab,
    registro(C.SERVICIO, 12, nombre(yo)),
    registro(yo, 16, Buffer.concat([`id=${id}`, `fn=${fn}`, `md=${md}`].map(t => Buffer.concat([Buffer.from([Buffer.byteLength(t)]), Buffer.from(t)])))),
    registro(yo, 33, Buffer.concat([srv, nombre('tele.local')])),
    registro('tele.local', 1, Buffer.from(ip.split('.').map(Number))),
  ]);
}
/// `dir`: dónde dejar el certificado. `mudas`: cuántas búsquedas no contesta. Devuelve lo que ha ido recibiendo.
async function receptor(dir, op = {}) {
  const [clave, cert] = ['tele.clave', 'tele.cert'].map(n => path.join(dir, n));
  execFileSync('openssl', [...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=tele'], '-keyout', clave, '-out', cert], { stdio: 'ignore' });
  const r = { recibido: [], preguntas: 0, op },
    vivos = new Set();
  const medio = (mas = {}) => ({
    type: 'MEDIA_STATUS',
    status: [{ mediaSessionId: 7, playerState: 'PLAYING', currentTime: r.t || 0, media: { duration: 120 }, ...mas }],
  });
  const s = tls.createServer({ key: fs.readFileSync(clave), cert: fs.readFileSync(cert) }, c => {
    vivos.add(c);
    c.on('error', () => {});
    c.on('close', () => vivos.delete(c));
    const manda = (de, ns, datos) => c.write(C.mensaje({ de, a: 'sender-ruster', ns, datos })),
      apps = si => ({
        type: 'RECEIVER_STATUS',
        status: { applications: si ? [{ appId: C.REPRODUCTOR, transportId: 'sala-1', sessionId: 'ses-1' }] : [] },
      });
    r.manda = manda;
    let b = Buffer.alloc(0);
    c.on('data', x => {
      b = Buffer.concat([b, x]);
      while (b.length >= 4 && b.length >= 4 + b.readUInt32BE(0)) {
        const n = b.readUInt32BE(0),
          m = C.leeMensaje(b.subarray(4, 4 + n)),
          { type, requestId } = m.datos;
        b = b.subarray(4 + n);
        r.recibido.push({ a: m.a, ...m.datos });
        const contesta = d => manda(m.a, m.ns, { ...d, requestId });
        if (type === 'PING') manda(m.a, m.ns, { type: 'PONG' });
        if (type === 'LAUNCH') contesta(op.noAbre ? { type: 'LAUNCH_ERROR' } : apps(true));
        if (type === 'LOAD') {
          r.t = m.datos.currentTime;
          contesta(op.noPuede ? { type: 'LOAD_FAILED' } : medio());
        }
        if (type === 'PAUSE') contesta(medio({ playerState: 'PAUSED' }));
        if (type === 'PLAY') contesta(medio());
        if (type === 'SEEK') {
          r.t = m.datos.currentTime;
          contesta(medio());
        }
        if (type === 'STOP') contesta(apps(false));
      }
    });
  });
  await new Promise(z => s.listen(0, '127.0.0.1', z));
  const u = dgram.createSocket('udp4');
  u.on('message', (m, de) => {
    r.preguntas++;
    if (!op.nadie) u.send(respuesta({ ...op, puerto: s.address().port }), de.port, de.address);
  });
  await new Promise(z => u.bind(0, '127.0.0.1', z));
  return Object.assign(r, {
    udp: u.address().port,
    puerto: s.address().port,
    corta: () => vivos.forEach(c => c.destroy()),
    cierra: () => {
      vivos.forEach(c => c.destroy());
      s.close();
      u.close();
    },
  });
}
module.exports = { receptor, respuesta };
