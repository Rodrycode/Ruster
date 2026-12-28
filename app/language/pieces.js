'use strict';
// Las piezas para traducir y para poner subtítulos. No van en el instalador: se bajan la primera vez que se piden, por la misma salida
// que lo demás (VPN, proxy o Tor), se comprueban con la huella de pieces.json y se borran en Ajustes.
const { app, session } = require('electron'),
  crypto = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  zlib = require('zlib'),
  { promisify } = require('util');
const D = require('../storage/data'),
  { baja: trozo, cabe, falla, trae } = require('../updates/download'),
  { t } = require('../i18n');
const LISTA = require('./pieces.json'),
  mandos = { piezas: LISTA.piezas, bases: LISTA.bases }; // Las pruebas ponen otras.
const MALO = t('idiomas.noEsLoEsperado');

const huella = b => crypto.createHash('sha256').update(b).digest('hex'),
  hay = k => Object.hasOwn(mandos.piezas, k),
  tamano = k => mandos.piezas[k].reduce((n, x) => n + x.t, 0),
  /// La versión va en el nombre de la carpeta: si Ruster trae otra, la vieja ya no cuenta.
  nombre = k => `${k}.${huella(JSON.stringify(mandos.piezas[k])).slice(0, 10)}`,
  fija = () => path.join(D.carpeta(), 'idiomas');
/// Lo que se baje desde una ventana privada va aparte y se borra con ellas: que esté un idioma ya cuenta qué se ha leído.
let aparte = '';
const APARTE = 'ruster-idiomas-';
const donde = (k, privada) =>
  [fija(), privada && aparte]
    .filter(Boolean)
    .map(d => path.join(d, nombre(k)))
    .find(d => fs.existsSync(d));
/// Las que faltan de esas.
const faltan = (l, privada) => l.filter(k => !donde(k, privada));
/// Los archivos de una, con la huella que tienen que tener, para que el motor la compruebe al leerlos.
const archivos = (k, privada) => {
  const d = donde(k, privada);
  if (!d) throw falla(t('idiomas.faltaBajar'));
  return mandos.piezas[k].flatMap(x =>
    x.saca
      ? Object.entries(x.saca).map(([n, h]) => ({ n: path.basename(n), ruta: path.join(d, path.basename(n)), h }))
      : [{ n: x.n, ruta: path.join(d, x.n), h: x.d || x.h }],
  );
};

/// Un archivo de dentro de un .tar.
function deTar(b, n) {
  for (let i = 0; i + 512 <= b.length;) {
    const suyo = b.toString('utf8', i, i + 100).replace(/\0[^]*$/, ''),
      t = parseInt(b.toString('latin1', i + 124, i + 136), 8) || 0;
    if (suyo.replace(/^\.\//, '') === n) return b.subarray(i + 512, i + 512 + t);
    i += 512 + Math.ceil(t / 512) * 512;
  }
  return Buffer.alloc(0);
}
/// Deja en `d` lo que hay dentro de lo bajado, comprobado otra vez.
async function abre(x, f, d) {
  const pon = async (n, b, h) => {
    if (huella(b) !== h) throw falla(MALO);
    await fs.promises.writeFile(path.join(d, path.basename(n)), b, { mode: 0o600 });
  };
  if (!x.saca && !x.d) return fs.promises.rename(f, path.join(d, x.n));
  const b = await fs.promises.readFile(f);
  await fs.promises.rm(f);
  const saca = promisify(/\.zst$/.test(x.u) ? zlib.zstdDecompress : zlib.gunzip);
  // Lo bajado ya es lo que tenía que ser; aun así, que no llene la memoria.
  const t = await saca(b, { maxOutputLength: 300e6 });
  if (x.d) return pon(x.n, t, x.d);
  for (const [n, h] of Object.entries(x.saca)) await pon(n, deTar(t, n), h);
}
let cola = Promise.resolve();
/// Baja las que falten, una detrás de otra. `v` es la ventana que lo pide. `avance` recibe los bytes que van y los que son.
function baja(l, { v, avance = () => {}, signal } = {}) {
  const r = cola.then(() => ya(l, v, avance, signal));
  cola = r.catch(() => {});
  return r;
}
async function ya(l, v, avance, signal) {
  const privada = !!v?.privada,
    f = faltan(l, privada),
    total = f.reduce((n, k) => n + tamano(k), 0),
    ses = v?.ses || session.defaultSession;
  if (!f.length) return;
  if (signal?.aborted) throw falla(t('descargas.cancelada'));
  avance(0, total);
  // Con la VPN o Tor aún conectando no se pide nada.
  await require('../network/proxy').espera(ses);
  await (v?.tor ? require('../network/tor') : require('../network/vpn')).listo();
  if (privada && !aparte) aparte = fs.mkdtempSync(path.join(app.getPath('temp'), APARTE));
  const base = privada ? aparte : fija();
  D.crea(base, 0o700);
  // Descomprimidas ocupan más, y mientras se abre una están las dos.
  if (!(await cabe(base, total * 2.5))) throw falla(t('version.sinSitio'));
  let van = 0;
  for (const k of f) {
    const d = path.join(base, nombre(k)),
      parte = d + '.parte';
    fs.rmSync(parte, { recursive: true, force: true });
    fs.mkdirSync(parte, { mode: 0o700 });
    try {
      for (const x of mandos.piezas[k]) {
        const g = path.join(parte, 'bajado');
        await trozo({
          url: x.u.replace(/^(\w):/, (t, b) => mandos.bases[b] ?? t),
          destino: g,
          a: { tam: x.t, sha256: x.h },
          signal,
          malo: MALO,
          pide: (u, corta) => trae(u, corta, ses),
          avance: n => avance(van + n, total),
        });
        van += x.t;
        await abre(x, g, parte);
      }
      if (signal?.aborted) throw falla(t('descargas.cancelada'));
      // Si mientras tanto se ha cerrado lo privado, su carpeta ya no está y esto falla: no queda nada.
      fs.renameSync(parte, d);
    } catch (e) {
      fs.rmSync(parte, { recursive: true, force: true });
      throw signal?.aborted ? falla(t('descargas.cancelada')) : e;
    }
  }
  if (!privada) limpia();
}
/// Las de otra versión de Ruster y las que se quedaron a medias.
function limpia() {
  const valen = new Set(Object.keys(mandos.piezas).map(nombre));
  for (const n of lee(fija())) if (!valen.has(n)) fs.rmSync(path.join(fija(), n), { recursive: true, force: true });
}
const lee = d => {
  try {
    return fs.readdirSync(d);
  } catch {
    return [];
  }
};
/// Las que están guardadas y lo que ocupan.
const guardadas = () =>
  Object.keys(mandos.piezas)
    .map(k => ({ k, d: path.join(fija(), nombre(k)) }))
    .filter(x => fs.existsSync(x.d))
    .map(({ k, d }) => ({ k, tam: lee(d).reduce((n, f) => n + fs.statSync(path.join(d, f)).size, 0) }));
function quita(k) {
  if (hay(k)) fs.rmSync(path.join(fija(), nombre(k)), { recursive: true, force: true });
}
/// Al cerrar la última ventana privada.
function olvida() {
  if (aparte) fs.rmSync(aparte, { recursive: true, force: true });
  aparte = '';
}
module.exports = { archivos, baja, deTar, faltan, guardadas, hay, limpia, mandos, olvida, quita, tamano };
