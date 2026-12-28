'use strict';
// Entrar con una passkey. El motor espera la llave sin enseñar nada: aquí se dice qué hacer y se deja cancelar.
const { ipcMain } = require('electron');
const D = require('../storage/data'),
  L = require('../storage/passkeys'),
  { dibujo } = require('./qr'),
  { deWC } = require('./window'),
  { origenDe } = require('./shared'),
  { t } = require('../i18n');
// El código para el móvil lo da el motor, si sabe (electron/electron#55427). Mientras no lo dé, nada de esto se enciende y el aviso dice
// que no se puede. Se guarda con la página que lo pidió: es de un solo uso y no vale para otra.
const codigos = new WeakMap(),
  marco = f => f && `${f.processId}:${f.routingId}`;
let puede = false;
const deMarco = f => {
  const wc = f && require('electron').webContents.fromFrame(f);
  return wc && deWC.get(wc) ? wc : null;
};
/// Llega al empezar cada petición que puede atender un móvil, antes o después de abrirse el aviso.
function movil(d) {
  try {
    const wc = deMarco(d.frame),
      qr = /^FIDO:\/\d{20,700}$/.test(d.qrCode) && dibujo(d.qrCode);
    if (!wc || !qr) return;
    puede = true;
    const quien = marco(d.frame),
      y = deWC.get(wc);
    codigos.set(wc, { quien, qr });
    for (const x of y.p?.pedidos || [])
      if (x.tipo === 'passkey' && x.datos.quien === quien) {
        x.datos.qr = qr;
        y.v.muestra();
      }
  } catch (e) {
    console.error('Passkey:', e.message);
  }
}
/// Ha acabado, bien o mal: ese código ya no sirve.
function movilFin(d) {
  try {
    const wc = deMarco(d.frame);
    if (!wc || codigos.get(wc)?.quien !== marco(d.frame)) return;
    codigos.delete(wc);
    const y = deWC.get(wc);
    if (y.p) for (const x of [...y.p.pedidos]) if (x.tipo === 'passkey' && x.datos.qr) x.fin('hecho');
  } catch (e) {
    console.error('Passkey:', e.message);
  }
}
ipcMain.handle('passkey-movil', () => puede);
const DE_PASSKEY = ['passkey', 'pin-passkey', 'cuenta-passkey'];
const cierra = (p, id) => {
  let n = 0;
  for (const x of [...p.pedidos])
    if (DE_PASSKEY.includes(x.tipo) && (id === undefined ? x.tipo === 'passkey' : x.datos.id === id)) {
      n++;
      x.fin(x.tipo === 'passkey' ? 'hecho' : null); // Al PIN nunca se le contesta con un texto: sería un PIN.
    }
  return n;
};
/// Quién lo pide, según Ruster y no según la página. Los recuadros de otra web se quedan fuera, y las conexiones sin cifrar también.
function quienPide(f) {
  try {
    const u = new URL(f.url),
      casa = u.hostname === 'localhost' || u.hostname.endsWith('.localhost');
    if (!origenDe(f)) return null;
    if (u.protocol !== 'https:' && !(casa && u.protocol === 'http:')) return null;
    if (/^[\d.]+$/.test(u.hostname) || u.hostname.includes(':')) return null;
    for (let p = f.parent; p; p = p.parent) if (origenDe(p) !== u.origin) return null;
    return { origen: u.origin, huesped: u.hostname };
  } catch {
    return null;
  }
}
/// Una web vale para sí misma o para su dominio, nunca para uno público como «co.uk» o «github.io». La lista entera la tiene Chromium: es la
/// misma pregunta que si podría poner ahí una cookie. Se hace en una sesión aparte, que no se guarda.
async function deSuDominio(rp, huesped) {
  if (rp === huesped) return true;
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(rp) || !huesped.endsWith('.' + rp)) return false;
  const c = require('electron').session.fromPartition('dominios-passkeys').cookies,
    url = `https://${huesped}/`,
    name = 'x' + require('crypto').randomUUID();
  try {
    await c.set({ url, name, value: '1', domain: rp, secure: true });
    const si = (await c.get({ name })).some(x => x.domain === '.' + rp && !x.hostOnly);
    await c.remove(url, name);
    return si;
  } catch {
    return false;
  }
}
const corto = (t, n = 200) => String(t ?? '').slice(0, n),
  enB64 = t => typeof t === 'string' && t.length <= 4096 && /^[\w-]+$/.test(t);
/// Lo que se puede hacer con las de este equipo: `null` si nada.
async function deAqui(e, y, crea, o) {
  const q = quienPide(e.senderFrame);
  if (!q || !o || y.v.privada || !L.posible() || !enB64(o.challenge)) return null;
  const rp = corto(o.rp || q.huesped, 253).toLowerCase();
  if (!(await deSuDominio(rp, q.huesped))) return null;
  const p = { rp, origen: q.origen, challenge: o.challenge },
    ids = l => (Array.isArray(l) ? l.slice(0, 200).map(String) : []);
  if (crea) {
    if (!o.algs?.includes?.(-7) || o.adjunta === 'cross-platform' || !enB64(o.uid)) return null;
    const ya = ids(o.excluye);
    return {
      ...p,
      uid: o.uid,
      rpNombre: corto(o.rpNombre),
      usuario: corto(o.usuario),
      nombre: corto(o.nombre),
      repetida: L.de(rp).some(x => ya.includes(x.id)),
    };
  }
  const solo = ids(o.permite),
    llaves = L.de(rp).filter(x => !solo.length || solo.includes(x.id));
  return llaves.length ? { ...p, llaves } : null;
}
/// Pide el PIN hasta que acierte, se canse o haya que esperar. La primera vez se elige.
async function conMaestra(y, p, datos) {
  let error = '';
  for (;;) {
    const nuevo = !L.conPin(),
      falta = L.espera(),
      pin = await y.v.pide(p, 'pin-passkey', { ...datos, nuevo, falta, error, minimo: L.MINIMO });
    if (typeof pin !== 'string') return null;
    if (nuevo) {
      if (L.vale(pin)) return L.estrena(pin);
      error = t('passkeys.pinCorto', { n: L.MINIMO });
      continue;
    }
    try {
      const m = await L.entra(pin);
      if (m) return m;
      error = t('passkeys.pinMal');
    } catch {
      error = t('passkeys.sinLlavero');
    }
  }
}
/// Con la de este equipo. Contesta lo que recibirá la web, o `true` si se deja.
async function usa(e, y, p, id, crea, a) {
  const origen = D.huesped(a.origen);
  let x = null;
  if (!crea) {
    let i = 0;
    if (a.llaves.length > 1)
      i = await y.v.pide(p, 'cuenta-passkey', {
        id,
        origen,
        lista: a.llaves.map(c => ({ nombre: c.nombre || c.usuario || t('passkeys.sinNombre'), de: c.usuario || '' })),
      });
    x = a.llaves[i];
    if (!x) return true;
  }
  const m = await conMaestra(y, p, { id, origen, crea, cuenta: crea ? a.usuario : x.usuario });
  if (!m) return true;
  try {
    // Mientras se escribía el PIN, la página ha podido irse a otra web.
    if (e.sender.isDestroyed() || quienPide(e.senderFrame)?.origen !== a.origen) return true;
    if (crea && a.repetida) return { error: 'InvalidStateError' };
    const r = crea ? L.crea(m, a) : L.firma(m, x.id, a);
    return r ? { crea, ...r } : true;
  } finally {
    m.fill(0);
  }
}
/// Contesta `false` si lo lleva el motor, `true` si hay que dejarlo porque se ha cancelado o se ha cambiado de página, o la passkey de este equipo.
ipcMain.handle('passkey', async (e, id, crea, o) => {
  const y = deWC.get(e.sender),
    p = y?.p,
    origen = D.huesped(e.senderFrame?.url || '');
  if (!p || !origen) return false;
  // Aislada, o con un certificado que no vale: ni la de este equipo ni una llave. Se deja sin preguntar nada.
  if (!origenDe(e.senderFrame)) return true;
  id = String(id);
  crea = !!crea;
  const a = await deAqui(e, y, crea, o).catch(() => null);
  if (acabadas.delete(id)) return false;
  const quien = marco(e.senderFrame),
    c = codigos.get(e.sender),
    qr = c?.quien === quien ? c.qr : null,
    r = await y.v.pide(p, 'passkey', { id, crea, origen, quien, qr, aqui: !!a });
  if (r === 'aqui' && a) return usa(e, y, p, id, crea, a).catch(() => true);
  return r !== 'hecho';
});
/// Si Ruster puede guardar y usar passkeys para esta página.
ipcMain.handle('passkey-aqui', e => {
  const y = deWC.get(e.sender);
  return !!y && !y.v.privada && L.posible() && !!quienPide(e.senderFrame);
});
// Las que acaban mientras se mira si se puede: su aviso ya no tiene que salir.
const acabadas = new Set();
ipcMain.on('passkey-fin', (e, id) => {
  const y = deWC.get(e.sender);
  if (y?.p && !cierra(y.p, String(id))) {
    acabadas.add(String(id));
    setTimeout(() => acabadas.delete(String(id)), 5000);
  }
});
/// Una llave con varias cuentas de la misma web. Si no se contesta, la página se queda esperando para siempre.
async function cuentas(d, sigue) {
  let id = null;
  try {
    const wc = d.frame && require('electron').webContents.fromFrame(d.frame),
      y = wc && deWC.get(wc);
    if (y?.p) {
      cierra(y.p);
      const i = await y.v.pide(y.p, 'cuenta-passkey', {
        origen: d.relyingPartyId,
        lista: d.accounts.map(c => ({ nombre: c.displayName || c.name || t('passkeys.sinNombre'), de: c.name || '' })),
      });
      id = d.accounts[i]?.credentialId ?? null;
    }
  } catch (e) {
    console.error('Passkey:', e.message);
  } finally {
    id ? sigue(id) : sigue();
  }
}
module.exports = { cuentas, movil, movilFin, quienPide, deSuDominio };
