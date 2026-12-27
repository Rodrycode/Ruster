'use strict';
// La carpeta común. Puede ser de la red o de la nube, y puede escribir en ella cualquiera que la vea: no se da nada por bueno.
// Todo va aparte del hilo principal y con un tiempo: una carpeta colgada no puede dejar Ruster parado.
const crypto = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  { TOPE } = require('./crypto');
const { constants: K } = fs,
  F = fs.promises;
/// Donde no existen (Windows), no hacen falta: `lstat` ya ha dicho qué es.
const SIN_SEGUIR = (K.O_NOFOLLOW || 0) | (K.O_NONBLOCK || 0);
/// Los cambian las pruebas.
const mandos = { corto: 10000, largo: 30000 };

/// De una en una. Si una se queda colgada, las siguientes fallan sin empezar: cada una ocuparía para siempre uno de los pocos hilos
/// que Ruster tiene para leer archivos.
let colgada = null;
// Sin traducir: solo va a la consola.
const noResponde = () => Object.assign(Error('la carpeta no responde'), { code: 'ETIMEDOUT' });
async function hace(f, ms) {
  if (colgada) throw noResponde();
  const p = f();
  let r;
  const tarde = new Promise((_, no) => {
    r = setTimeout(() => {
      colgada = p;
      p.catch(() => {}).finally(() => (colgada = null));
      no(noResponde());
    }, ms);
  });
  try {
    return await Promise.race([p, tarde]);
  } finally {
    clearTimeout(r);
  }
}
const marca = s => `${s.size} ${s.mtimeMs} ${s.ino}`;
/// ¿Está, y es una carpeta de verdad y no un enlace a otro sitio?
const esta = dir =>
  hace(async () => {
    try {
      return (await F.lstat(dir)).isDirectory();
    } catch (e) {
      if (['ENOENT', 'ENOTDIR'].includes(e.code)) return false;
      throw e;
    }
  }, mandos.corto);
/// La crea y comprueba que se puede escribir. No se siguen enlaces: si ya hay uno con ese nombre, falla.
const crea = dir =>
  hace(async () => {
    await F.mkdir(dir, { mode: 0o700 }).catch(e => {
      if (e.code !== 'EEXIST') throw e;
    });
    if (!(await F.lstat(dir)).isDirectory()) throw Error('no es una carpeta');
    const f = path.join(dir, `.${crypto.randomBytes(12).toString('hex')}.tmp`);
    await F.writeFile(f, '', { flag: 'wx', mode: 0o600 });
    await F.rm(f);
  }, mandos.corto);
const lista = dir => hace(() => F.readdir(dir), mandos.corto);
/// Cómo está cada uno, sin abrirlo. De lo que no sea un archivo normal, nada.
const mira = (dir, nombres) =>
  hace(async () => {
    const r = new Map();
    for (const n of nombres) {
      const s = await F.lstat(path.join(dir, n)).catch(() => null);
      if (s?.isFile()) r.set(n, { marca: marca(s), t: s.mtimeMs, tam: s.size });
    }
    return r;
  }, mandos.corto);
/// Lo que lleva. Falla si no es un archivo normal o pasa de lo que puede ocupar, aunque diga otra cosa.
const lee = f =>
  hace(async () => {
    const s = await F.lstat(f);
    if (!s.isFile() || s.size > TOPE) throw Error('no es un archivo de estos');
    const h = await F.open(f, K.O_RDONLY | SIN_SEGUIR);
    try {
      const y = await h.stat();
      if (!y.isFile() || y.size > TOPE) throw Error('no es un archivo de estos');
      const b = Buffer.alloc(y.size + 1);
      let n = 0;
      for (;;) {
        const { bytesRead } = await h.read(b, n, b.length - n, n);
        if (!bytesRead) break;
        n += bytesRead;
        if (n > y.size) throw Error('ha crecido mientras se leía');
      }
      return b.subarray(0, n);
    } finally {
      await h.close();
    }
  }, mandos.largo);
/// De golpe: un equipo que lo lea a medias no puede ver medio archivo. El temporal tiene un nombre que nadie puede adivinar y se crea
/// nuevo: con un enlace puesto en su sitio se escribiría en otro archivo del usuario.
const escribe = (dir, nombre, b) =>
  hace(async () => {
    if (!(await F.lstat(dir)).isDirectory()) throw Error('no es una carpeta');
    const tmp = path.join(dir, `.${crypto.randomBytes(12).toString('hex')}.tmp`),
      h = await F.open(tmp, 'wx', 0o600);
    try {
      try {
        await h.writeFile(b);
        await h.sync().catch(e => {
          if (!['EINVAL', 'ENOTSUP', 'ENOSYS'].includes(e.code)) throw e; // Hay carpetas de red que no saben.
        });
      } finally {
        await h.close();
      }
      await F.rename(tmp, path.join(dir, nombre));
    } catch (e) {
      await F.rm(tmp, { force: true }).catch(() => {});
      throw e;
    }
    return marca(await F.lstat(path.join(dir, nombre)));
  }, mandos.largo);
const quita = f => hace(() => F.rm(f, { force: true }), mandos.corto);
/// Los temporales que dejara un corte de luz. Solo los de hace más de un día, de quien sean.
const barre = (dir, nombres) =>
  hace(async () => {
    for (const n of nombres.filter(n => /^\.[0-9a-f]{24}\.tmp$/.test(n)).slice(0, 50)) {
      const s = await F.lstat(path.join(dir, n)).catch(() => null);
      if (s?.isFile() && Date.now() - s.mtimeMs > 864e5) await F.rm(path.join(dir, n), { force: true }).catch(() => {});
    }
  }, mandos.corto);
module.exports = { mandos, esta, crea, lista, mira, lee, escribe, quita, barre };
