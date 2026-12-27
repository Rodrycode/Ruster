'use strict';
// Antiphishing. Lo que se sabe malo (listas bajadas al equipo), lo que imita a otra web (lookalike.js) y lo que la página pide.
// Nada de lo que se visita sale de aquí. Va aparte del escudo: apagarlo en una web no quita esto.
const fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  { CASAS, dominio } = require('../storage/domain'),
  B = require('./phishing-lists'),
  L = require('./lookalike'),
  P = require('../profiles/profiles'),
  { conCalma } = require('../profiles/locks');
const mandos = { nueva: 24 * 3600e3 };
/// Alojamientos compartidos que alguna lista da por malos enteros: una página mala no hace mala a toda la casa.
const ENTERAS = new Set([
  ...CASAS,
  'mybluehost.me',
  'temporary.site',
  'weebly.com',
  'gitbook.io',
  'webflow.io',
  'wixsite.com',
]);
const NUMERO = /^\d{1,3}(\.\d{1,3}){3}$/,
  DE_CASA =
    /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|localhost$)|\.(local|lan|home|internal|localhost)$|^\[/;

let malos = new Float64Array(0);
const dejadas = new Set(), // Donde el usuario ha querido entrar. Hasta cerrar Ruster.
  avisadas = new Set(), // De las que se ha avisado, aunque luego haya entrado.
  carpeta = () => path.join(P.raiz(), 'fraude'), // Las mismas para todos los perfiles.
  encendido = () => D.datos().antifraude !== false;

let deCuando = 0;
const cuando = () => {
  try {
    return fs.statSync(path.join(carpeta(), 'lista.bin')).mtimeMs;
  } catch {
    return 0;
  }
};
const carga = () => {
  deCuando = cuando();
  malos = B.abre(carpeta());
};
let bajando = null;
const actualizar = () =>
  (bajando ||= (async () => {
    // La misma sesión que las del escudo: sin cookies, y por la VPN o el proxy si los hay.
    const s = require('electron').session.fromPartition('listas');
    await require('../network/proxy').aplica(s);
    await require('../network/vpn').listo();
    await conCalma(path.join(P.raiz(), 'fraude', 'candado'), async () => {
      // Las que otro perfil haya bajado mientras tanto ya no tocan.
      if (await B.baja((u, o) => s.fetch(u, { ...o, credentials: 'omit', cache: 'no-store' }), carpeta())) carga();
    });
  })()
    .catch(e => console.error('Listas de fraudes:', e.message))
    .finally(() => (bajando = null)));
function vigila() {
  if (!encendido() || D.datos().listasSolas === false || !require('electron').net.isOnline()) return;
  if (cuando() !== deCuando) carga(); // Las ha bajado otro perfil.
  if (B.tocan(carpeta()).length) actualizar();
}
function iniciar() {
  carga();
  setTimeout(vigila, 15e3).unref?.();
  setInterval(vigila, 5 * 60e3).unref?.();
}

/// Las webs con contraseña guardada son del usuario: ni se bloquean, ni se dejan imitar.
let suyas = { n: -1, l: [], s: new Set() };
function mias() {
  const l = D.claves.todas();
  if (suyas.de !== l || suyas.n !== l.length) {
    const h = l.map(x => D.huesped(x.o));
    suyas = { de: l, n: l.length, l: L.suyas(h), s: new Set(h.map(dominio)) };
  }
  return suyas;
}
const enLista = h => {
  const p = h.split('.');
  for (let i = 0; i < p.length - 1; i++) {
    const d = p.slice(i).join('.');
    if (B.esta(malos, d) && !(i && ENTERAS.has(d)) && !ENTERAS.has(h)) return true;
  }
  return false;
};
/// Lo que se sabe de una dirección solo con leerla. `null` si nada.
function mira(u, aunque) {
  if (!encendido() || !/^https?:/.test(u)) return null;
  const h = D.huesped(u).toLowerCase(),
    m = mias();
  if (!h || DE_CASA.test(h) || (!aunque && dejadas.has(h)) || m.s.has(dominio(h))) return null;
  const s = L.mira(h, m.l);
  if (!L.esMarca(h) && enLista(h)) return { nivel: 'alto', por: 'lista', ...(s && { nombre: s.nombre, real: s.real }) };
  return s;
}
/// ¿Se ha avisado de ella, o se avisaría? Ahí Ruster no rellena nada, aunque el usuario haya querido entrar.
const marcada = u => encendido() && (avisadas.has(D.huesped(u).toLowerCase()) || !!mira(u, true));
/// Antes de cargarla. Solo lo que no tiene otra explicación.
const corta = u => {
  const s = mira(u);
  return s?.nivel === 'alto' ? s : null;
};

const SIN_DUEÑO = h => NUMERO.test(h) || L.BARATA.test(h) || [...CASAS].some(c => h.endsWith('.' + c));
/// La página pide algo delicado: `que` es clave, tarjeta o semilla. `dice`, el título y el nombre del logotipo.
function pide(u, que, dice) {
  if (!encendido()) return null;
  const h = D.huesped(u).toLowerCase();
  if (!h || DE_CASA.test(h) || dejadas.has(h) || mias().s.has(dominio(h)) || L.esMarca(h)) return null;
  if (que === 'semilla') return { por: 'semilla' };
  const s = mira(u);
  if (s) return { ...s, que };
  const m = SIN_DUEÑO(h) && L.nombrada(dice);
  return m ? { por: 'pagina', nombre: m.nombre, real: m.real, que } : null;
}
/// ¿Ha entrado aquí otro día?
const conocida = h => {
  const d = dominio(h),
    antes = Date.now() - mandos.nueva;
  return mias().s.has(d) || D.datos().historial.some(x => (x.t < antes || x.n > 5) && dominio(D.huesped(x.url)) === d);
};
/// ¿Lo que se escribe en `u` es la contraseña guardada de otra web? Devuelve de cuál. No se guarda ni se apunta.
function ajena(u, clave) {
  if (!encendido() || clave.length < 6 || !D.claves.posible()) return null;
  const h = D.huesped(u).toLowerCase(),
    d = dominio(h);
  if (!h || DE_CASA.test(h) || dejadas.has(h) || L.esMarca(h) || conocida(h)) return null;
  const x = D.claves.todas().find(y => dominio(D.huesped(y.o)) !== d && D.claves.abre(y) === clave);
  return x ? { por: 'clave', nombre: D.huesped(x.o), real: D.huesped(x.o), sospecha: !!mira(u) } : null;
}
const dejada = u => dejadas.has(D.huesped(u).toLowerCase());
const deja = u => dejadas.add(D.huesped(u).toLowerCase());
/// En lugar de la página. Lo que se hace desde ahí sale de `p.fraude`, no de lo que diga la dirección.
function avisa(p, u, s) {
  const wc = p.vista?.webContents;
  if (!wc || wc.isDestroyed()) return;
  p.fraude = { u, ...s };
  avisadas.add(D.huesped(u).toLowerCase());
  const q = new URLSearchParams({ c: 'fraude', u, por: s.por, n: s.nombre || '', r: s.real || '', q: s.que || '' });
  wc.stop();
  wc.loadURL('ruster://error/?' + q).catch(() => {});
}
const deCasa = h => DE_CASA.test(h);
module.exports = {
  deCasa,
  iniciar,
  actualizar,
  carga,
  mira,
  corta,
  marcada,
  pide,
  ajena,
  deja,
  dejada,
  avisa,
  encendido,
  mandos,
  dejadas,
};
