'use strict';
// Baja el instalador y lo comprueba. Nada de lo que hay aquí ejecuta nada.
const crypto = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  { pipeline } = require('stream/promises');
/// Un fallo con lo que hay que decirle al usuario.
const falla = para => Object.assign(Error(para), { para });
const QUIETA = 60e3,
  MALO = 'El archivo no es el que publicó Ruster. Se ha borrado.';

/// ¿Quedan `n` bytes libres en el disco de `dir`? El motor de Windows 7 no sabe decirlo: ahí se reserva el sitio y se suelta.
async function cabe(dir, n) {
  if (fs.promises.statfs) {
    const s = await fs.promises.statfs(dir);
    return s.bavail * s.bsize >= n;
  }
  const f = path.join(dir, 'reserva');
  try {
    await fs.promises.writeFile(f, '');
    await fs.promises.truncate(f, n);
    return true;
  } catch {
    return false;
  } finally {
    fs.rmSync(f, { force: true });
  }
}
/// ¿Es `f` justo el archivo que dice update.json? Entero y sin fiarse de lo que se miró antes.
async function vale(f, { tam, sha256 }) {
  try {
    if ((await fs.promises.stat(f)).size !== tam) return false;
    const h = crypto.createHash('sha256');
    await pipeline(fs.createReadStream(f), h);
    return h.digest('hex') === sha256;
  } catch {
    return false;
  }
}
/// Una respuesta de la red, por partes, para no tener cientos de megas en memoria. El `fetch` de Windows 7 no sabe darla así.
const trae = (url, corta, ses) =>
  new Promise((si, no) => {
    const { net, session } = require('electron'),
      q = net.request({ url, session: ses || session.defaultSession, credentials: 'omit', cache: 'no-store' });
    corta.addEventListener('abort', () => (q.abort(), no(Error('cortada'))), { once: true });
    q.on('error', no);
    q.on('response', r => {
      if (r.statusCode === 200) return si(r);
      q.abort();
      no(Error('respuesta ' + r.statusCode));
    });
    q.end();
  });
/// Deja en `destino` el archivo `a`, ya comprobado, o no deja nada. `signal` es para cancelar; `avance` recibe los bytes que van.
/// `malo`: qué se dice si no es el que tenía que ser.
async function baja({ url, destino, a, signal, avance = () => {}, pide = trae, quieta = QUIETA, malo = MALO }) {
  const parte = destino + '.parte',
    corta = new AbortController(),
    para = () => corta.abort();
  let reloj, // Si no llega nada en un minuto, se da por cortada.
    van = 0;
  const vive = () => {
    clearTimeout(reloj);
    reloj = setTimeout(para, quieta);
  };
  if (signal?.aborted) para();
  signal?.addEventListener('abort', para, { once: true });
  vive();
  try {
    await pipeline(
      await pide(url, corta.signal),
      async function* (l) {
        for await (const b of l) {
          vive();
          van += b.length;
          if (van > a.tam) throw falla(malo);
          avance(van);
          yield b;
        }
      },
      fs.createWriteStream(parte, { mode: 0o600 }),
      { signal: corta.signal },
    );
    if (van < a.tam) throw Error('ha llegado a medias');
    if (!(await vale(parte, a))) throw falla(malo);
    if (signal?.aborted) throw Error('cancelada');
    fs.renameSync(parte, destino);
  } catch (e) {
    fs.rmSync(parte, { force: true });
    if (e.code === 'ENOSPC') throw falla('No queda sitio en el disco.');
    throw e.para ? e : Object.assign(falla('La descarga se ha cortado. Vuelve a intentarlo.'), { cause: e });
  } finally {
    clearTimeout(reloj);
    signal?.removeEventListener('abort', para);
  }
}
/// Quita lo que hubiera de otras veces, menos `queda`. En Windows puede estar aún en uso: ya se quitará la próxima.
function limpia(dir, queda) {
  let l = [];
  try {
    l = fs.readdirSync(dir);
  } catch {}
  for (const n of l)
    if (n !== queda)
      try {
        fs.rmSync(path.join(dir, n), { recursive: true, force: true });
      } catch {}
}
module.exports = { baja, trae, cabe, vale, limpia, falla };
