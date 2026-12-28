'use strict';
// Borrar lo que se guarda al navegar: todo, lo de una web o lo elegido al cerrar Ruster.
const { app, session } = require('electron');
const C = require('./columns'),
  D = require('./data'),
  G = require('../downloads/downloads'),
  L = require('../network/learned-sites'),
  V = require('../windows/window'),
  previa = require('./previous-session'),
  { dominio } = require('./domain');
/// Lo que deja una web además de las cookies.
const GUARDADO = ['backgroundFetch', 'fileSystems', 'indexedDB', 'localStorage', 'serviceWorkers', 'webSQL'];
const TOPE = 5000;

/// Las direcciones que se conocen de unos dominios. Lo guardado va por dirección, y Chromium no da una lista: salen de las cookies,
/// del historial y de lo abierto.
function origenes(doms, cookies) {
  const l = new Set();
  const pon = (h, o) => {
    if (!doms.includes(dominio(h))) return;
    for (const e of ['https', 'http']) l.add(`${e}://${h}`);
    if (o) l.add(o);
  };
  for (const d of doms) for (const h of [d, 'www.' + d]) pon(h);
  for (const c of cookies) pon(c.domain.replace(/^\./, ''));
  const de = url => {
    const o = D.origen(url);
    if (o) pon(new URL(o).hostname, o);
  };
  for (const x of D.datos().historial) de(x.url);
  for (const v of V.ventanas) for (const p of v.pestanas) de(p.url);
  // Sin URL.canParse, que el motor de Windows 7 no tiene.
  return [...l].flatMap(o => {
    try {
      return [new URL(o).origin];
    } catch {
      return [];
    }
  });
}
/// Una a una: con nombres sin dominio de verdad, como localhost, Chromium se las salta.
const quitaCookies = (ses, l) =>
  Promise.all(
    l.map(c =>
      ses.cookies
        .remove(`http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}${c.path || '/'}`, c.name)
        .catch(() => {}),
    ),
  );
/// Las webs que han dejado cookies, por orden.
async function webs(ses = session.defaultSession) {
  const m = new Map();
  for (const c of await ses.cookies.get({})) {
    const d = dominio(c.domain);
    m.set(d, (m.get(d) || 0) + 1);
  }
  return [...m].map(([web, cookies]) => ({ web, cookies })).sort((a, b) => a.web.localeCompare(b.web));
}
/// Todo lo de una web, con sus subdominios. Las demás no se tocan.
async function borraWeb(web, ses = session.defaultSession) {
  const d = dominio(web);
  if (!d) return;
  const cookies = await ses.cookies.get({}),
    origins = origenes([d], cookies);
  await ses.clearData({ dataTypes: [...GUARDADO, 'cookies', 'cache'], origins });
  await quitaCookies(
    ses,
    (await ses.cookies.get({})).filter(c => dominio(c.domain) === d),
  );
}
/// Las cookies y lo guardado de todas las webs, menos de `conserva`. Lo de las extensiones no es de ninguna web y se queda.
async function borraGuardado(ses, conserva = []) {
  const cookies = await ses.cookies.get({}),
    suyas = ses.extensions?.getAllExtensions?.() || ses.getAllExtensions?.() || [],
    excludeOrigins = [
      ...suyas.map(e => `chrome-extension://${e.id}`),
      ...(conserva.length ? origenes(conserva, cookies) : []),
    ];
  await ses.clearData({ dataTypes: [...GUARDADO, 'cookies'], ...(excludeOrigins.length ? { excludeOrigins } : {}) });
  await quitaCookies(
    ses,
    (await ses.cookies.get({})).filter(c => !conserva.includes(dominio(c.domain))),
  );
}
/// Lo que se elige en Ajustes. Primero las cookies: para saber las direcciones que se conservan hace falta el historial.
async function borra(x, conserva = []) {
  const ses = session.defaultSession;
  if (x.cookies) {
    await borraGuardado(ses, conserva);
    await ses.clearAuthCache();
  }
  if (x.historial) {
    G.borra();
    D.datos().historial = [];
    previa.ventanas = [];
    for (const y of V.ventanas) if (!y.privada) y.cerradas = [];
    L.olvida();
    require('../network/vpn-refused').olvida();
    require('../network/https').olvida();
    C.olvidaVisitas();
    V.olvidaIconos();
  }
  if (x.cache) {
    await ses.clearCache();
    await ses.clearHostResolverCache();
  }
  if (x.permisos) {
    D.datos().permisos = {};
    require('../windows/devices').olvidaTodo();
  }
  D.guardar();
}

/// Lo que hay que borrar al cerrar, o nada.
const alCerrar = () => {
  const s = D.datos().alSalir;
  return s.historial || s.cookies || s.cache ? s : null;
};
/// Al reiniciar para actualizar, o para cambiar de idioma, no se borra: vuelve todo como estaba. Si aquello se quedó a medias, ya no cuenta.
const actualizando = () =>
  Date.now() - Math.max(D.datos().versiones?.poniendo?.t || 0, D.datos().reinicio || 0) < 3600e3;
async function limpia() {
  const d = D.datos(),
    s = alCerrar();
  let tarda;
  const bien = await Promise.race([
    borra(s, d.conservan).then(
      () => true,
      e => console.error('Borrar al cerrar:', e.message),
    ),
    new Promise(n => (tarda = setTimeout(n, TOPE))),
  ]);
  clearTimeout(tarda);
  // Las pestañas de la última vez también son historial, salvo que se quiera volver a ellas. Las fijadas se quedan: vuelven siempre.
  if (s.historial && !d.restaurar)
    d.sesion = D.ventanasDe(d.sesion.map(v => ({ ...v, pestanas: v.pestanas.filter(p => p.fijada) })));
  if (bien) d.sinLimpiar = false; // Si no, se acaba al abrir.
  D.ya();
}
let paso = '';
/// En `will-quit`, ya sin ventanas: se borra y entonces se sale.
function sale(e) {
  if (paso === 'hecho' || !alCerrar() || actualizando()) return;
  e.preventDefault();
  if (paso) return;
  paso = 'va';
  limpia().finally(() => {
    paso = 'hecho';
    app.quit();
  });
}
/// Antes de la primera ventana. Si la última vez no llegó a borrarse, porque se cayó o se apagó el equipo, se borra ahora.
async function abre() {
  const d = D.datos();
  if (d.sinLimpiar && alCerrar() && !actualizando()) await limpia();
  apunta();
}
/// Desde ahora hay algo que borrar al cerrar.
function apunta() {
  const si = !!alCerrar();
  if (D.datos().sinLimpiar === si) return;
  D.datos().sinLimpiar = si;
  D.guardar();
}
module.exports = { webs, borraWeb, borra, sale, abre, apunta };
