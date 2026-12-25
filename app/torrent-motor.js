'use strict';
// El motor de torrents, en un proceso aparte: comprobar cada trozo cuesta y así la ventana no se entera.
// Recibe órdenes de torrent.js y cuenta cómo va. No decide nada: ni dónde se guarda ni qué se baja.
const fs = require('fs'),
  path = require('path'),
  { WebTorrent, parseTorrent } = require('./webtorrent');
const di = m => process.parentPort.postMessage(m),
  vivos = new Map();
let c;
// Sin abrir puertos en el router y sin dejar la subida de casa sin sitio.
const cliente = () => {
  if (!c) {
    c = new WebTorrent({ natUpnp: false, natPmp: false, uploadLimit: 500e3, maxConns: 60 });
    c.on('error', e => {
      c = null;
      for (const [id, x] of vivos) falla(id, x, e);
      vivos.clear();
    });
  }
  return c;
};
const falla = (id, x, e) => {
  clearInterval(x.reloj);
  di({ id, que: 'error', texto: String(e?.message || e) });
};
const pares = t =>
  t.wires.map(w => (w.remoteAddress && w.remotePort ? `${w.remoteAddress}:${w.remotePort}` : '')).filter(Boolean);
const ficha = t => ({
  hash: t.infoHash,
  nombre: t.name,
  tam: t.length,
  archivos: t.files.map(f => ({ nombre: f.path, tam: f.length })),
});
const suelta = (id, luego) => {
  const x = vivos.get(id);
  vivos.delete(id);
  if (!x) return luego?.();
  clearInterval(x.reloj);
  if (!x.t || x.t.destroyed) return luego?.();
  apunta(x);
  x.t.destroy({ destroyStore: false }, () => luego?.());
};
/// Qué trozos están ya en el disco: al volver a abrir, no hay que repasarlos todos.
const apunta = x => {
  if (!x.bits || !x.t?.ready || !x.t.bitfield) return;
  try {
    fs.writeFileSync(x.bits + '.tmp', Buffer.from(x.t.bitfield.buffer));
    fs.renameSync(x.bits + '.tmp', x.bits);
  } catch {}
};

const ORDENES = {
  /// Qué lleva dentro. De un .torrent se sabe al momento; de un enlace magnet hay que preguntárselo a quien lo comparte.
  async mira({ id, dato, dir }) {
    if (typeof dato !== 'string') {
      const t = await parseTorrent(new Uint8Array(dato));
      return di({ id, que: 'ficha', ...ficha(t), torrent: Buffer.from(dato) });
    }
    const x = { t: cliente().add(dato, { path: dir, deselect: true }) };
    vivos.set(id, x);
    x.t.on('error', e => {
      if (vivos.delete(id)) falla(id, x, e);
    });
    x.t.on('metadata', () => {
      if (vivos.get(id) === x) di({ id, que: 'ficha', ...ficha(x.t), torrent: Buffer.from(x.t.torrentFile) });
    });
  },
  baja({ id, torrent, dir, elegidos, bits }) {
    const antes = vivos.get(id)?.t,
      amigos = antes && !antes.destroyed ? pares(antes) : [];
    suelta(id, () => {
      let bitfield;
      try {
        bitfield = new Uint8Array(fs.readFileSync(bits));
      } catch {}
      const x = { bits, t: cliente().add(Buffer.from(torrent), { path: dir, deselect: true, bitfield }) },
        t = x.t;
      let vuelta = 0,
        fin = false;
      vivos.set(id, x);
      const cuenta = () => {
        if (fin || t.destroyed || !t.ready) return;
        const l = elegidos.map(i => t.files[i]).filter(Boolean),
          total = l.reduce((n, f) => n + f.length, 0),
          recibido = l.reduce((n, f) => n + (f.done ? f.length : Math.max(0, f.downloaded)), 0),
          ritmo = t.downloadSpeed;
        if (l.every(f => f.done)) {
          fin = true;
          return suelta(id, () => di({ id, que: 'hecho', total }));
        }
        di({ id, que: 'va', recibido: Math.min(recibido, total), total, ritmo, pares: t.numPeers });
        if (++vuelta % 10 === 0) apunta(x);
      };
      t.on('error', e => {
        if (vivos.get(id) === x) {
          vivos.delete(id);
          falla(id, x, e);
        }
      });
      t.on('ready', () => {
        for (const i of elegidos) t.files[i]?.select();
        for (const p of amigos) t.addPeer(p);
        cuenta();
      });
      t.on('done', cuenta);
      x.reloj = setInterval(cuenta, 500);
    });
  },
  /// Pausar es soltarlo guardando lo bajado: la pausa de WebTorrent deja seguir a quien ya estaba conectado.
  suelta({ id }) {
    suelta(id, () => di({ id, que: 'suelto' }));
  },
  fin() {
    for (const x of vivos.values()) apunta(x);
    process.exit(0);
  },
};
process.parentPort.on('message', async ({ data }) => {
  try {
    await ORDENES[data.o]?.(data);
  } catch (e) {
    di({ id: data.id, que: 'error', texto: String(e?.message || e) });
  }
});
process.on('uncaughtException', e => console.error('Torrent:', e?.message || e));
process.on('unhandledRejection', e => console.error('Torrent:', e?.message || e));
