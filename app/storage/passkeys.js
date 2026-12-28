'use strict';
// Las passkeys guardadas en este equipo. Son de quien lo usa: no se envían, no se sincronizan y no van a los registros.
// Cada clave privada va cifrada con una maestra; la maestra, con el PIN; y todo ello, con el llavero del sistema.
const { safeStorage } = require('electron'),
  crypto = require('crypto'),
  { promisify } = require('util'),
  path = require('path');
const D = require('./data');
const scrypt = promisify(crypto.scrypt),
  COSTE = { N: 2 ** 17, r: 8, p: 1, maxmem: 2 ** 28 },
  MINIMO = 6,
  GRATIS = 5, // Los fallos seguidos antes de hacer esperar.
  b64 = b => Buffer.from(b).toString('base64url'),
  de64 = t => Buffer.from(String(t), 'base64url'),
  sha = x => crypto.createHash('sha256').update(x).digest();
const fichero = () => path.join(D.carpeta(), 'passkeys.json');
let datos;
const todo = () => (datos ||= { sal: '', maestra: '', fallos: 0, hasta: 0, llaves: [], ...D.leer(fichero()) });
const guarda = () => D.escribir(fichero(), JSON.stringify(todo()));
const cierra = (clave, dato, de) => {
    const iv = crypto.randomBytes(12),
      c = crypto.createCipheriv('aes-256-gcm', clave, iv).setAAD(Buffer.from(de));
    return safeStorage
      .encryptString(Buffer.concat([iv, c.update(dato), c.final(), c.getAuthTag()]).toString('base64'))
      .toString('base64');
  },
  deLlavero = dato => Buffer.from(safeStorage.decryptString(Buffer.from(dato, 'base64')), 'base64'),
  abre = (clave, b, de) => {
    const c = crypto.createDecipheriv('aes-256-gcm', clave, b.subarray(0, 12), { authTagLength: 16 });
    c.setAAD(Buffer.from(de)).setAuthTag(b.subarray(-16));
    return Buffer.concat([c.update(b.subarray(12, -16)), c.final()]);
  },
  dePin = (pin, sal) => scrypt(String(pin).normalize('NFKC'), de64(sal), 32, COSTE);
const deQuien = x => `${x.rp}\n${x.id}`;
const vale = pin => typeof pin === 'string' && pin.length >= MINIMO && pin.length <= 128;
/// Un PIN sin ninguna passkey no guarda nada: no cuenta, y se puede poner otro.
const conPin = () => !!todo().maestra && todo().llaves.length > 0;
/// Con qué se cifra ahora lo guardado. Cambia al empezar de cero: una clave maestra de antes ya no vale para guardar.
let epoca = {};
const abiertas = new WeakMap(), // De cada clave maestra entregada, su época.
  porPoner = new WeakMap(); // Y de las recién estrenadas, lo que se guarda con su primera passkey.
/// Lo que falta, en segundos, para poder volver a probar el PIN.
const espera = () => (conPin() ? Math.max(0, Math.ceil((todo().hasta - Date.now()) / 1000)) : 0);
async function conSuPin(maestra, pin) {
  const sal = b64(crypto.randomBytes(16));
  return { sal, maestra: cierra(await dePin(pin, sal), maestra, 'maestra'), fallos: 0, hasta: 0 };
}
/// Elige el PIN. No se guarda hasta que hay una passkey: si se deja a medias, no queda nada, y dos a la vez no se pisan.
async function estrena(pin) {
  if (conPin() || !vale(pin)) throw Error('No se puede poner ese PIN');
  const maestra = crypto.randomBytes(32);
  porPoner.set(maestra, await conSuPin(maestra, pin));
  return maestra;
}
let turno = Promise.resolve();
/// La clave maestra, o `null` si el PIN no es. El fallo se apunta antes de mirar: cerrar Ruster a tiempo no lo evita. De uno en uno.
/// Si el llavero no contesta falla, y no cuenta: no se ha llegado a probar el PIN.
function entra(pin) {
  const r = turno.then(async () => {
    const t = todo();
    if (!conPin() || espera()) return null;
    const de = epoca,
      guardada = deLlavero(t.maestra),
      { sal } = t;
    t.fallos++;
    if (t.fallos >= GRATIS) t.hasta = Date.now() + Math.min(30 * 2 ** (t.fallos - GRATIS), 3600) * 1000;
    guarda();
    let m;
    try {
      m = abre(await dePin(pin, sal), guardada, 'maestra');
    } catch {
      return null;
    }
    if (de !== epoca) return null;
    Object.assign(t, { fallos: 0, hasta: 0 });
    guarda();
    abiertas.set(m, de);
    return m;
  });
  turno = r.catch(() => {});
  return r;
}
async function cambiaPin(viejo, nuevo) {
  if (!vale(nuevo)) return false;
  const m = await entra(viejo);
  if (!m) return false;
  const x = await conSuPin(m, nuevo);
  if (abiertas.get(m) !== epoca) return false;
  Object.assign(todo(), x);
  guarda();
  return true;
}
/// CBOR, lo justo: https://www.w3.org/TR/webauthn-3/#sctn-attestation
const bytes = b =>
    Buffer.concat([
      b.length < 256 ? Buffer.from([0x58, b.length]) : Buffer.from([0x59, b.length >> 8, b.length & 255]),
      b,
    ]),
  texto = t => Buffer.concat([Buffer.from([0x60 + t.length]), Buffer.from(t)]);
// Siempre con el usuario presente y comprobado (0x01 y 0x04): nada se firma sin el PIN. La cuenta de usos va a cero, como en las demás.
const autenticador = (rp, marcas, ...resto) => Buffer.concat([sha(rp), Buffer.from([marcas, 0, 0, 0, 0]), ...resto]);
const cliente = (type, challenge, origin) =>
  Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false }));
function crea(maestra, { rp, rpNombre, uid, usuario, nombre, challenge, origen }) {
  const estrenada = porPoner.get(maestra);
  if (estrenada ? conPin() : abiertas.get(maestra) !== epoca) throw Error('Esa clave ya no vale');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }),
    j = publicKey.export({ format: 'jwk' }),
    id = crypto.randomBytes(32),
    x = { id: b64(id), rp, rpNombre, uid, usuario, nombre, creada: Date.now() };
  x.secreto = cierra(maestra, privateKey.export({ format: 'der', type: 'pkcs8' }), deQuien(x));
  const cose = Buffer.concat([
      Buffer.from('a5010203262001', 'hex'),
      Buffer.from([0x21]),
      bytes(de64(j.x)),
      Buffer.from([0x22]),
      bytes(de64(j.y)),
    ]),
    ad = autenticador(rp, 0x45, Buffer.alloc(16), Buffer.from([0, id.length]), id, cose);
  if (estrenada) {
    porPoner.delete(maestra);
    abiertas.set(maestra, (epoca = {}));
    Object.assign(todo(), estrenada);
  }
  // La misma cuenta de la misma web se cambia por la nueva, como manda la norma.
  todo().llaves = [...todo().llaves.filter(y => y.rp !== rp || y.uid !== uid), x];
  guarda();
  return {
    id: x.id,
    clientDataJSON: b64(cliente('webauthn.create', challenge, origen)),
    authenticatorData: b64(ad),
    attestationObject: b64(
      Buffer.concat([
        Buffer.from([0xa3]),
        texto('fmt'),
        texto('none'),
        texto('attStmt'),
        Buffer.from([0xa0]),
        texto('authData'),
        bytes(ad),
      ]),
    ),
    publicKey: b64(publicKey.export({ format: 'der', type: 'spki' })),
  };
}
function firma(maestra, id, { rp, challenge, origen }) {
  const x = todo().llaves.find(y => y.id === id && y.rp === rp);
  if (!x) return null;
  const k = crypto.createPrivateKey({
      key: abre(maestra, deLlavero(x.secreto), deQuien(x)),
      format: 'der',
      type: 'pkcs8',
    }),
    ad = autenticador(rp, 0x05),
    c = cliente('webauthn.get', challenge, origen);
  x.usada = Date.now();
  guarda();
  return {
    id,
    clientDataJSON: b64(c),
    authenticatorData: b64(ad),
    signature: b64(crypto.sign('sha256', Buffer.concat([ad, sha(c)]), k)),
    userHandle: x.uid,
  };
}
module.exports = {
  posible: () => D.claves.posible(),
  de: rp => todo().llaves.filter(x => x.rp === rp),
  /// Para enseñarlas en Ruster: sin nada secreto.
  lista: () =>
    todo().llaves.map(({ id, rp, usuario, nombre, creada, usada }) => ({ id, rp, usuario, nombre, creada, usada })),
  /// Sin ninguna, el PIN tampoco hace falta: así se empieza de nuevo si se olvida.
  quita(id) {
    const t = todo();
    t.llaves = t.llaves.filter(x => x.id !== id);
    if (!t.llaves.length) {
      Object.assign(t, { sal: '', maestra: '', fallos: 0, hasta: 0 });
      epoca = {};
    }
    guarda();
  },
  conPin,
  vale,
  espera,
  estrena,
  entra,
  cambiaPin,
  crea,
  firma,
  MINIMO,
};
