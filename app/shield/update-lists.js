'use strict';
// Pone al día las listas con Ruster cerrado. Lo llama el sistema una vez al día (ruster-lists.timer), sin abrir ninguna ventana.
const fs = require('fs'),
  path = require('path'),
  https = require('https'),
  zlib = require('zlib');
const { preparar } = require('./engine'),
  L = require('./lists');
const C = path.join(process.env.XDG_CONFIG_HOME || path.join(require('os').homedir(), '.config'), 'Ruster');
/// Parecido a fetch, pero con https a secas: el fetch de Node fallaba con varias listas a la vez.
const trae = (u, o = {}, saltos = 3) =>
  new Promise((si, no) => {
    https
      .get(
        u,
        { headers: { 'accept-encoding': 'gzip', 'user-agent': 'Mozilla/5.0', ...o.headers }, signal: o.signal },
        r => {
          if (r.statusCode >= 301 && r.statusCode <= 308 && r.statusCode !== 304 && r.headers.location && saltos) {
            r.resume();
            return trae(new URL(r.headers.location, u).href, o, saltos - 1).then(si, no);
          }
          const t = [],
            s = r.statusCode === 200 && r.headers['content-encoding'] === 'gzip' ? r.pipe(zlib.createGunzip()) : r;
          r.on('error', no);
          s.on('error', no);
          s.on('data', x => t.push(x));
          s.on('end', () => {
            const b = Buffer.concat(t).toString();
            si({
              status: r.statusCode,
              ok: r.statusCode === 200,
              headers: { get: k => r.headers[k] },
              text: async () => b,
            });
          });
        },
      )
      .on('error', no);
  });
const abierto = () => {
  try {
    const p = +fs.readlinkSync(path.join(C, 'SingletonLock')).split('-').at(-1);
    process.kill(p, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};
(async () => {
  let d;
  try {
    d = JSON.parse(fs.readFileSync(path.join(C, 'datos.json'), 'utf8'));
  } catch {
    return console.log('Ruster no se ha usado todavía');
  }
  if (d.listasSolas === false) return console.log('Desactivado en los ajustes');
  if (d.vpn) return console.log('Está puesta la VPN: lo hará Ruster, por ella');
  if (['manual', 'auto'].includes(d.proxy?.modo))
    return console.log('Hay un proxy puesto: lo hará Ruster, que sabe usarlo');
  if (abierto()) return console.log('Ruster está abierto: lo hará él cuando no se use');
  const e = L.leeEstado(C);
  if (!process.argv.includes('--ya') && !L.toca(e, true)) return console.log('Las listas están al día');
  const destino = path.join(C, 'escudo.motor');
  const r = await L.bajar(trae, C, { cookies: d.sinCookies !== false, version: huella() });
  if (r.cambia || !fs.existsSync(destino)) {
    preparar(destino, r.listas);
    r.estado.cambiado = Date.now();
  } else {
    const t = new Date();
    fs.utimesSync(destino, t, t);
  }
  L.guardaEstado(C, { ...r.estado, cookies: d.sinCookies !== false });
  console.log(r.cambia ? 'Listas nuevas:' : 'Sin cambios:', r.estado.cuantas, 'listas,', r.estado.fallos, 'fallos');
})().catch(e => {
  console.error('Listas del escudo:', e.message);
  process.exitCode = 1;
});
function huella() {
  return require('./engine').version();
}
