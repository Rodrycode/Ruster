'use strict';
// Candados entre procesos: dos perfiles abiertos no pueden escribir a la vez en lo que comparten.
const crypto = require('crypto'),
  fs = require('fs'),
  path = require('path');
const mio = `${process.pid} ${crypto.randomBytes(8).toString('hex')}`,
  dor = ms => new Promise(r => setTimeout(r, ms)),
  /// Lo mismo, sin soltar el proceso. Solo para esperas de milésimas.
  para = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const vive = pid => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
const dueno = f => {
  try {
    return fs.readFileSync(f, 'utf8');
  } catch {
    return null;
  }
};
/// Abandonado: su proceso ya no está, o lleva más de `caduca` con él. Recién creado puede estar aún vacío.
function abandonado(f, quien, caduca) {
  try {
    const edad = Date.now() - fs.statSync(f).mtimeMs,
      pid = parseInt(quien, 10);
    return pid > 0 && vive(pid) ? edad > caduca : edad > 2000;
  } catch {
    return false;
  }
}
/// Lo coge si está libre o abandonado. Nunca espera.
function coge(f, caduca = 600e3) {
  try {
    fs.writeFileSync(f, mio, { flag: 'wx', mode: 0o600 });
    return true;
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
  const quien = dueno(f);
  if (quien === null || !abandonado(f, quien, caduca)) return false;
  // Se aparta con otro nombre: si dos lo intentan a la vez, solo uno puede. Y si entre medias ya era de otro, se le devuelve.
  const aparte = `${f}.${process.pid}.viejo`;
  try {
    fs.renameSync(f, aparte);
    if (dueno(aparte) !== quien) fs.linkSync(aparte, f);
  } catch {}
  fs.rmSync(aparte, { force: true });
  return false;
}
const suelta = f => {
  if (dueno(f) === mio) fs.rmSync(f, { force: true });
};
/// Hace `h` con el candado puesto. Para lo que se lee, se cambia y se escribe de una vez.
function con(f, h, espera = 3000) {
  for (const fin = Date.now() + espera; !coge(f, 10e3);) {
    if (Date.now() > fin) throw Error('Otro Ruster está usando ' + path.basename(f));
    para(15);
  }
  try {
    return h();
  } finally {
    suelta(f);
  }
}
/// Igual, para lo que tarda, como una descarga. El segundo espera a que acabe el primero y se encuentra el trabajo hecho.
/// Dentro de un mismo proceso no protege: de eso ya se encarga cada uno.
async function conCalma(f, h, espera = 300e3) {
  fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
  for (const fin = Date.now() + espera; !coge(f);) {
    if (Date.now() > fin) throw Error('Otro Ruster está usando ' + path.basename(f));
    await dor(250);
  }
  try {
    return await h();
  } finally {
    suelta(f);
  }
}
module.exports = { coge, suelta, con, conCalma };
