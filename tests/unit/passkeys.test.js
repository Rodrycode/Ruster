const { test, beforeEach } = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  fs = require('node:fs'),
  path = require('node:path');
const { app, carpeta } = require('./fake-electron.js');
const F = path.join(carpeta, 'passkeys.json'),
  de64 = t => Buffer.from(t, 'base64url'),
  sha = x => crypto.createHash('sha256').update(x).digest(),
  PIN = 'gato-azul-7',
  WEB = { rp: 'ejemplo.com', origen: 'https://www.ejemplo.com', challenge: 'cmV0bw' },
  ANA = { ...WEB, rpNombre: 'Ejemplo', uid: 'YW5h', usuario: 'ana@ejemplo.com', nombre: 'Ana' };
let L;
/// Como si se abriera Ruster otra vez.
const otra = () => {
  delete require.cache[require.resolve('../../app/storage/passkeys.js')];
  return (L = app('storage/passkeys.js'));
};
beforeEach(() => {
  fs.rmSync(F, { force: true });
  otra();
});
const firmada = (c, r) =>
  crypto.verify(
    'sha256',
    Buffer.concat([de64(r.authenticatorData), sha(de64(r.clientDataJSON))]),
    crypto.createPublicKey({ key: de64(c.publicKey), format: 'der', type: 'spki' }),
    de64(r.signature),
  );
test('crea una y entra con ella, también al volver a abrir', async () => {
  const c = L.crea(await L.estrena(PIN), ANA);
  otra();
  const m = await L.entra(PIN),
    r = L.firma(m, c.id, WEB);
  assert.ok(firmada(c, r));
  assert.deepEqual(JSON.parse(de64(r.clientDataJSON)), {
    type: 'webauthn.get',
    challenge: 'cmV0bw',
    origin: 'https://www.ejemplo.com',
    crossOrigin: false,
  });
  const a = de64(r.authenticatorData);
  assert.deepEqual(a.subarray(0, 32), sha('ejemplo.com'));
  assert.equal(a[32], 5, 'presente y comprobado');
  assert.equal(r.userHandle, 'YW5h');
});
test('en el disco no hay nada legible de la clave, y solo lo lee su dueño', async () => {
  const m = await L.estrena(PIN);
  L.crea(m, ANA);
  const t = fs.readFileSync(F, 'utf8');
  assert.ok(!t.includes(PIN) && !t.includes(m.toString('base64')) && !t.includes(m.toString('base64url')));
  if (process.platform !== 'win32') assert.equal(fs.statSync(F).mode & 0o777, 0o600);
});
test('la lista no lleva nada secreto', async () => {
  L.crea(await L.estrena(PIN), ANA);
  assert.deepEqual(Object.keys(L.lista()[0]).sort(), ['creada', 'id', 'nombre', 'rp', 'usada', 'usuario']);
});
test('una web no usa la de otra', async () => {
  const m = await L.estrena(PIN),
    c = L.crea(m, ANA);
  assert.equal(L.firma(m, c.id, { ...WEB, rp: 'otra.com' }), null);
  assert.deepEqual(L.de('otra.com'), []);
});
test('cambiar en el disco la web de una clave la deja sin servir', async () => {
  const c = L.crea(await L.estrena(PIN), ANA),
    t = JSON.parse(fs.readFileSync(F, 'utf8'));
  t.llaves[0].rp = 'otra.com';
  fs.writeFileSync(F, JSON.stringify(t));
  otra();
  const m = await L.entra(PIN);
  assert.throws(() => L.firma(m, c.id, { ...WEB, rp: 'otra.com' }));
});
test('tras cinco fallos hay que esperar, y cerrar Ruster no lo quita', async () => {
  L.crea(await L.estrena(PIN), ANA);
  for (let i = 0; i < 5; i++) assert.equal(await L.entra('no es este'), null);
  assert.ok(L.espera() > 25 && L.espera() <= 30);
  otra();
  assert.ok(L.espera() > 25);
  assert.equal(await L.entra(PIN), null, 'ni con el bueno');
});
test('probar muchos a la vez no se salta la espera', async () => {
  L.crea(await L.estrena(PIN), ANA);
  await Promise.all(Array.from({ length: 12 }, () => L.entra('no es este')));
  assert.equal(JSON.parse(fs.readFileSync(F, 'utf8')).fallos, 5);
});
test('acertar pone los fallos a cero', async () => {
  L.crea(await L.estrena(PIN), ANA);
  for (let i = 0; i < 4; i++) await L.entra('no es este');
  assert.ok(await L.entra(PIN));
  assert.equal(JSON.parse(fs.readFileSync(F, 'utf8')).fallos, 0);
});
test('se cambia el PIN sin perder ninguna', async () => {
  const c = L.crea(await L.estrena(PIN), ANA);
  assert.equal(await L.cambiaPin('no es este', 'otro-pin'), false);
  assert.equal(await L.cambiaPin(PIN, 'corto'), false);
  assert.equal(await L.cambiaPin(PIN, 'otro-pin'), true);
  assert.equal(await L.entra(PIN), null);
  assert.ok(firmada(c, L.firma(await L.entra('otro-pin'), c.id, WEB)));
});
test('no se puede estrenar otro PIN encima, ni poner uno corto', async () => {
  await assert.rejects(L.estrena('12345'));
  L.crea(await L.estrena(PIN), ANA);
  await assert.rejects(L.estrena('otro-pin'));
});
test('la misma cuenta se cambia por la nueva; al borrar la última se empieza de cero', async () => {
  const m = await L.estrena(PIN);
  L.crea(m, ANA);
  const c = L.crea(m, ANA),
    d = L.crea(m, { ...ANA, uid: 'bHVpcw', usuario: 'luis' });
  assert.equal(L.lista().length, 2);
  L.quita(c.id);
  assert.ok(L.conPin());
  L.quita(d.id);
  assert.ok(!L.conPin());
});
test('dos estrenos a la vez: vale el primero que guarda, y el otro no estropea nada', async () => {
  const [a, b] = await Promise.all([L.estrena('111111'), L.estrena('222222')]),
    c = L.crea(b, ANA);
  assert.throws(() => L.crea(a, { ...ANA, uid: 'bHVpcw' }));
  otra();
  assert.equal(await L.entra('111111'), null);
  assert.ok(firmada(c, L.firma(await L.entra('222222'), c.id, WEB)));
  assert.equal(L.lista().length, 1);
});
test('un PIN que se queda sin ninguna passkey no obliga a nada', async () => {
  await L.estrena(PIN);
  assert.ok(!L.conPin());
  assert.ok(!fs.existsSync(F));
  // También si ya estaba así en el disco, con sus fallos.
  L.crea(await L.estrena(PIN), ANA);
  const t = JSON.parse(fs.readFileSync(F, 'utf8'));
  fs.writeFileSync(F, JSON.stringify({ ...t, llaves: [], fallos: 9, hasta: Date.now() + 9e5 }));
  otra();
  assert.ok(!L.conPin());
  assert.equal(L.espera(), 0);
  const c = L.crea(await L.estrena('otro-pin'), ANA);
  assert.ok(firmada(c, L.firma(await L.entra('otro-pin'), c.id, WEB)));
});
test('la clave de antes de empezar de cero ya no guarda nada', async () => {
  const c = L.crea(await L.estrena(PIN), ANA),
    m = await L.entra(PIN);
  L.quita(c.id);
  assert.throws(() => L.crea(m, ANA));
  assert.equal(L.lista().length, 0);
});
test('con el llavero cerrado falla sin contar como un PIN malo', async t => {
  L.crea(await L.estrena(PIN), ANA);
  const { safeStorage } = require('electron'),
    antes = safeStorage.decryptString;
  t.after(() => (safeStorage.decryptString = antes));
  safeStorage.decryptString = () => {
    throw Error('cerrado');
  };
  for (let i = 0; i < 6; i++) await assert.rejects(L.entra(PIN));
  assert.equal(L.espera(), 0);
  safeStorage.decryptString = antes;
  assert.ok(await L.entra(PIN));
});
