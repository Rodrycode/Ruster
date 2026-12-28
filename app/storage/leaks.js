'use strict';
// ¿Ha salido alguna contraseña guardada en una filtración? Se pregunta a Have I Been Pwned sin decirle cuál es: se le mandan los
// cinco primeros caracteres de su huella, contesta con cientos que empiezan igual, y se busca aquí. Apagado hasta que se enciende.
const { createHash } = require('crypto');
const D = require('./data');
const mandos = {
  trae: async p => {
    const s = require('electron').session.fromPartition('listas');
    await require('../network/proxy').aplica(s);
    await require('../network/vpn').listo();
    // Con relleno: así ni el tamaño de la respuesta dice nada.
    const r = await s.fetch('https://api.pwnedpasswords.com/range/' + p, {
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'Add-Padding': 'true' },
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw Error('ha contestado ' + r.status);
    return r.text();
  },
};
const huella = p => createHash('sha1').update(p).digest('hex').toUpperCase();
/// Cuántas veces sale cada una. El resultado no se guarda en ningún sitio.
async function mira() {
  if (!D.datos().filtradas || !D.claves.posible()) return { lista: [] };
  const porTrozo = new Map();
  for (const x of D.claves.todas()) {
    const p = D.claves.abre(x);
    if (!p) continue;
    const h = huella(p),
      k = h.slice(0, 5);
    if (!porTrozo.has(k)) porTrozo.set(k, []);
    porTrozo.get(k).push({ o: x.o, u: x.u, resto: h.slice(5) });
  }
  const cola = [...porTrozo],
    lista = [];
  let fallos = 0;
  await Promise.all(
    [1, 2, 3, 4].map(async () => {
      for (let q; (q = cola.shift());)
        try {
          const m = new Map((await mandos.trae(q[0])).split(/\r?\n/).map(l => l.split(':')));
          for (const x of q[1]) if (+m.get(x.resto) > 0) lista.push({ o: x.o, u: x.u, veces: +m.get(x.resto) });
        } catch {
          fallos++;
        }
    }),
  );
  return { lista, fallos };
}
module.exports = { mira, mandos, huella };
