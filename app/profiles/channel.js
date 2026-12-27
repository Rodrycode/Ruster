'use strict';
// Cómo se habla con otro perfil abierto: preguntarle cómo está o pedirle que se cierre. Solo eso, y solo dentro del mismo usuario.
const crypto = require('crypto'),
  fs = require('fs'),
  net = require('net'),
  path = require('path'),
  P = require('./profiles');
/// Las rutas de estos canales no pueden ser largas: en Linux va donde los demás del usuario, si lo hay.
function canal(id) {
  const n = 'ruster-' + crypto.createHash('sha256').update(P.carpeta(id)).digest('hex').slice(0, 16);
  if (process.platform === 'win32') return '\\\\.\\pipe\\' + n;
  const r = process.platform === 'linux' && process.env.XDG_RUNTIME_DIR;
  return r ? path.join(r, n + '.sock') : path.join(P.carpeta(id), 'canal');
}
let servidor = null;
/// `ordenes`: lo que sabe contestar. Sigue abierto hasta que el proceso acaba: mientras contesta, está vivo.
function escucha(ordenes) {
  if (servidor) return;
  const f = canal(P.actual());
  // El de una vez que se cerró de golpe. No puede ser de otro proceso: solo hay uno por carpeta.
  if (process.platform !== 'win32') fs.rmSync(f, { force: true });
  servidor = net.createServer(c => {
    let t = '';
    c.setEncoding('utf8');
    c.on('error', () => {});
    c.setTimeout(5000, () => c.destroy());
    c.on('data', x => {
      t += x;
      if (t.length > 1000) return c.destroy();
      if (!t.includes('\n')) return;
      let o;
      try {
        o = JSON.parse(t.split('\n')[0]);
      } catch {}
      const h = Object.hasOwn(ordenes, o?.orden) ? ordenes[o.orden](o) : null;
      c.end(JSON.stringify(h ?? {}) + '\n');
    });
  });
  servidor.on('error', e => {
    console.error('Perfiles:', e.message);
    servidor = null;
  });
  servidor.listen(f, () => {
    if (process.platform !== 'win32') fs.chmodSync(f, 0o600);
  });
  servidor.unref();
}
/// Lo que contesta ese perfil, o nada si no está abierto.
const pide = (id, o, ms = 4000) =>
  new Promise(si => {
    let t = '';
    const c = net.connect(canal(id)),
      fin = x => {
        clearTimeout(reloj);
        c.destroy();
        si(x);
      },
      // Conecta y no contesta: está abierto, pero ocupado.
      reloj = setTimeout(() => fin(c.connecting ? null : {}), ms);
    c.setEncoding('utf8');
    c.on('connect', () => c.write(JSON.stringify(o) + '\n'));
    c.on('error', () => fin(null));
    c.on('data', x => {
      t += x;
      if (!t.includes('\n')) return;
      try {
        fin(JSON.parse(t));
      } catch {
        fin({});
      }
    });
    c.on('close', () => fin(null));
  });
/// Los demás que están abiertos, con lo que contestan.
async function abiertos() {
  if (!P.hay()) return [];
  const ids = P.todos()
      .filter(p => !p.actual)
      .map(p => (p.id === P.PRINCIPAL ? '' : p.id)),
    l = await Promise.all(
      ids.map(async id => ({ id, nombre: P.datosDe(id).nombre, como: await pide(id, { orden: 'estado' }) })),
    );
  return l.filter(x => x.como);
}
const dor = ms => new Promise(r => setTimeout(r, ms));
/// Les pide que se cierren y espera. Devuelve los que siguen abiertos: una página puede haber pedido no cerrarse.
async function cierra(ids, o = {}, ms = 20000) {
  await Promise.all(ids.map(id => pide(id, { ...o, orden: 'cierra' })));
  let quedan = ids;
  for (const fin = Date.now() + ms; quedan.length && Date.now() < fin;) {
    await dor(200);
    const l = await Promise.all(quedan.map(id => pide(id, { orden: 'estado' }, 1500)));
    quedan = quedan.filter((_, i) => l[i]);
  }
  return quedan;
}
module.exports = { escucha, pide, abiertos, cierra };
