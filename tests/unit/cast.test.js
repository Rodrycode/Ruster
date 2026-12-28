'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  { carpeta, app } = require('./fake-electron'),
  C = app('network/cast.js'),
  { receptor, respuesta } = require('../fixtures/cast-receiver.js');
const espera = async f => {
  for (let i = 0; i < 100 && !f(); i++) await new Promise(s => setTimeout(s, 20));
  return f();
};
Object.assign(C.mandos, { busca: 400, espera: 1500, destino: '127.0.0.1', redes: () => ['127.0.0.1'] });
const deCasa = C.mandos.vale;

test('los mensajes van y vuelven iguales', () => {
  const m = { de: 'sender-ruster', a: 'receiver-0', ns: C.NS.aparato, datos: { type: 'X', t: 'ñ'.repeat(300) } },
    b = C.mensaje(m);
  assert.equal(b.readUInt32BE(0), b.length - 4);
  assert.deepEqual(C.leeMensaje(b.subarray(4)), m);
  assert.throws(() => C.leeMensaje(b.subarray(4, 60)));
});
test('se entiende lo que contesta un aparato, y no se fía', () => {
  const x = respuesta({ ip: '192.168.1.40', puerto: 8009 });
  assert.deepEqual(C.leeRespuesta(x, '192.168.1.40'), [
    { id: 'abc123', nombre: 'Salón', modelo: 'Chromecast', ip: '192.168.1.40', puerto: 8009 },
  ]);
  assert.equal(C.leeRespuesta(respuesta({ ip: '93.184.216.34', puerto: 8009 }), '93.184.216.34').length, 0, 'de fuera');
  assert.equal(C.leeRespuesta(respuesta({ ip: '192.168.1.1', puerto: 80 }), '192.168.1.1').length, 0, 'puerto raro');
  assert.equal(C.leeRespuesta(respuesta({ ip: '127.0.0.1', puerto: 8009 }), '127.0.0.1').length, 0, 'este equipo');
  for (let i = 0; i < x.length; i++) assert.doesNotThrow(() => C.leeRespuesta(x.subarray(0, i), '192.168.1.2'));
  // Un nombre que apunta a sí mismo.
  const bucle = Buffer.concat([Buffer.from([0, 0, 0x84, 0, 0, 0, 0, 1, 0, 0, 0, 0]), Buffer.from([0xc0, 12, 0, 12])]);
  assert.deepEqual(C.leeRespuesta(bucle, '192.168.1.2'), []);
});
test('qué se puede mandar', () => {
  assert.equal(C.tipoDe('https://a.test/v.MP4?x=1'), 'video/mp4');
  assert.equal(C.tipoDe('https://a.test/l.m3u8'), 'application/x-mpegURL');
  for (const u of ['https://a.test/', 'blob:https://a.test/v.mp4', 'file:///v.mp4', 'no'])
    assert.equal(C.tipoDe(u), '', u);
});
test('encontrarla, mandar un vídeo, pausarlo, moverse y pararlo', async t => {
  const r = await receptor(carpeta);
  t.after(r.cierra);
  C.mandos.puerto = r.udp;
  C.mandos.vale = ip => ip === '127.0.0.1';
  const l = [];
  await C.busca(x => l.push(x)).fin;
  C.mandos.vale = deCasa;
  assert.equal(l.length, 1, 'una vez, aunque conteste dos');
  const tele = new C.Tele(l[0]);
  await tele.conecta();
  await tele.pon({ url: 'https://a.test/v.mp4', tipo: 'video/mp4', titulo: 'Prueba', t: 30 });
  const carga = r.recibido.find(x => x.type === 'LOAD');
  assert.equal(carga.a, 'sala-1');
  assert.equal(carga.media.contentId, 'https://a.test/v.mp4');
  assert.equal(carga.currentTime, 30);
  assert.deepEqual([tele.estado.t, tele.estado.dura, tele.estado.pausa], [30, 120, false]);
  await tele.pausa(true);
  assert.ok(tele.estado.pausa);
  await tele.va(55);
  assert.equal(tele.estado.t, 55);
  r.manda('receiver-0', C.NS.latido, { type: 'PING' });
  assert.ok(await espera(() => r.recibido.some(x => x.type === 'PONG')));
  let fin;
  tele.once('fin', e => (fin = e));
  await tele.para();
  assert.equal(fin, null);
  assert.ok(r.recibido.some(x => x.type === 'STOP' && x.sessionId === 'ses-1'));
});
test('los fallos se cuentan, y no se queda esperando', async t => {
  for (const [op, dice] of [
    [{ noAbre: true }, /no deja abrir/],
    [{ noPuede: true }, /no ha podido abrir ese vídeo/],
  ]) {
    const r = await receptor(carpeta, op);
    t.after(r.cierra);
    const tele = new C.Tele({ ip: '127.0.0.1', puerto: r.puerto });
    await tele.conecta();
    await assert.rejects(tele.pon({ url: 'https://a.test/v.mp4', tipo: 'video/mp4' }), dice);
    tele.cierra();
  }
  const r = await receptor(carpeta);
  const tele = new C.Tele({ ip: '127.0.0.1', puerto: r.puerto });
  await tele.conecta();
  await tele.pon({ url: 'https://a.test/v.mp4', tipo: 'video/mp4' });
  const fin = new Promise(s => tele.once('fin', s));
  r.corta();
  assert.match((await fin).message, /cerrado/);
  r.cierra();
  await assert.rejects(new C.Tele({ ip: '127.0.0.1', puerto: r.puerto }).conecta(), /No se puede hablar/);
});
