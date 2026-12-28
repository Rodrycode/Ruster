'use strict';
// Muchas webs no dejan entrar a quien llega por la red Tor, que es por donde va la VPN de países. Enseñan un error suyo que no dice por qué,
// y parece que falla Ruster. Aquí se dice, y se ofrece probar por otra salida: a veces una está vetada y la siguiente no.
const D = require('../storage/data'),
  L = require('./learned-sites'),
  R = require('./vpn'),
  { dominio } = require('../storage/domain'),
  { deWC } = require('../windows/shared'),
  { t } = require('../i18n');
const RECHAZO = [401, 403, 406, 418, 429, 451, 460, 503],
  AJUSTES = 'ruster://ajustes/#seguridad',
  PRUEBAS = 3; // Las otras salidas que se ofrecen. Si ninguna vale, es que no quiere a ninguna.
const probadas = new Map(); // Por web: las salidas que ya se han probado.
const mandos = {
  pausa: 700,
  espera: 2500,
  reto: 12000,
  // YouTube deja ver el vídeo, pero los comentarios se quedan dando vueltas para siempre (#128).
  comentarios: /^https:\/\/www\.youtube\.com\/youtubei\/v1\/next\b/,
};
/// Lo aprendido de otros días, solo en este equipo: qué webs rechazan la VPN y con qué país entraron. Las webs cambian, así que caduca.
/// Las ventanas de incógnito ni lo usan ni dejan nada.
const DURA = 14 * 86400e3,
  TOPE = 200;
function memoria(h, crea) {
  const m = (D.datos().vpnWebs ||= {}),
    k = dominio(h);
  if (m[k] && Date.now() - m[k].t > DURA) delete m[k];
  if (!m[k] && crea) {
    m[k] = { t: Date.now(), pais: '', ninguna: false };
    const l = Object.keys(m);
    if (l.length > TOPE) delete m[l.reduce((a, b) => (m[a].t < m[b].t ? a : b))];
  }
  return Object.hasOwn(m, k) ? m[k] : null;
}
function recuerda(v, h, x) {
  if (v.privada) return;
  Object.assign(memoria(h, true), x, { t: Date.now() });
  D.guardar();
}
const olvida = () => {
  D.datos().vpnWebs = {};
  probadas.clear();
};
/// Lo que se le dice al usuario, y el botón. En una VPN propia la salida es siempre la misma. `falta`: qué no sale, si la web abre a medias.
function aviso(v, p, h, falta = '') {
  const m = v.privada ? null : memoria(h),
    n = m?.ninguna ? PRUEBAS : probadas.get(h) || 0,
    ver = { texto: t('vpnRechazo.ver'), hacer: () => v.abreInterna(AJUSTES) };
  if (!R.cambiaSalida())
    return [falta ? t('vpnRechazo.tuya', { web: h }) + ': ' + falta : t('vpnRechazo.tuya', { web: h }), ver];
  if (m?.pais && m.pais !== R.pais() && R.vale(m.pais))
    return [
      t('vpnRechazo.otroDia', { web: h, pais: R.nombre(m.pais) }),
      { texto: t('comun.cambiar'), hacer: () => otra(v, p, m.pais) },
    ];
  if (n >= PRUEBAS) {
    // Los comentarios de YouTube y lo que sale a medias no impiden entrar.
    if (!falta) recuerda(v, h, { ninguna: true, pais: '' });
    return [falta ? t('vpnRechazo.ninguna', { web: h }) + ': ' + falta : t('vpnRechazo.apagala', { web: h }), ver];
  }
  return [
    t('vpnRechazo.salida', { web: h }) + (falta && ': ' + falta),
    { texto: t('vpnRechazo.probarOtra'), hacer: () => otra(v, p) },
  ];
}
/// La misma VPN, saliendo por otro sitio. Lo demás que hubiera abierto pasa también a la nueva.
async function otra(v, p, pais) {
  const u = p.url,
    h = D.huesped(u);
  probadas.set(h, (probadas.get(h) || 0) + 1);
  if (probadas.size > 200) probadas.delete(probadas.keys().next().value);
  p.avisadaVpn = '';
  p.negado = null;
  p.trasRechazo = h;
  await (pais ? R.pon(pais) : R.reinicia());
  // Espera a que conecte. Si mientras tanto se ha cerrado la pestaña o se ha ido a otra web, nada.
  const wc = p.vista?.webContents;
  if (p.url === u && wc && !wc.isDestroyed()) v.carga(p, u);
}
/// Mira una pestaña que ha terminado de cargar.
function mira(v, p) {
  const wc = p.vista?.webContents,
    url = p.url,
    h = D.huesped(url);
  clearTimeout(p.relojVpn);
  if (!R.activa() || v.tor || !D.origen(url) || !wc || wc.isDestroyed()) return;
  const r = L.respuesta(wc.id, url);
  if (!r || !RECHAZO.includes(r.codigo)) {
    // En YouTube la página abre siempre: que abra no dice que valga la salida.
    if (r?.codigo < 400 && !p.avisadaVpn) {
      probadas.delete(h);
      const m = v.privada ? null : memoria(h);
      // Ha entrado después de que otra salida no valiera, o ya entra donde no entraba.
      if (p.trasRechazo === h || (m && (m.ninguna || !m.pais))) recuerda(v, h, { ninguna: false, pais: R.pais() });
      p.trasRechazo = '';
    }
    return;
  }
  // Algunas comprueban primero que no es un robot, y luego entran solas.
  p.relojVpn = setTimeout(
    async () => {
      if (wc.isDestroyed() || p.url !== url || v.actual !== p || L.respuesta(wc.id, url) !== r) return;
      // Un 403 con la página entera detrás no es un rechazo.
      const letras = await wc
        .executeJavaScriptInIsolatedWorld(998, [{ code: '(document.body?.innerText || "").trim().length' }])
        .catch(() => 0);
      if (letras < 3000 && p.url === url && v.actual === p) v.avisa(...aviso(v, p, h));
    },
    r.desafio ? mandos.reto : mandos.espera,
  );
}
/// Webs que abren pero a medias: la página pasa y a lo que pide después le dicen que no. ¿Qué falta? Nada, si no se nota.
function falta(d, p) {
  if (d.statusCode === 403 && mandos.comentarios.test(d.url)) return t('vpnRechazo.comentarios');
  if (![403, 429, 503].includes(d.statusCode) || !['script', 'stylesheet'].includes(d.resourceType)) return '';
  // Solo lo suyo: a los de fuera se les corta por muchas otras cosas. Un script suelto no suele notarse; los estilos, sí.
  if (dominio(D.huesped(d.url)) !== dominio(D.huesped(p.url))) return '';
  if (p.negado?.url !== p.url) p.negado = { url: p.url, n: 0 };
  p.negado.n += d.resourceType === 'stylesheet' ? 2 : 1;
  return p.negado.n >= 2 ? t('vpnRechazo.aMedias') : '';
}
function apunta(d) {
  if (d.statusCode < 400 || d.resourceType === 'mainFrame' || !R.activa()) return;
  const y = d.webContents && deWC.get(d.webContents);
  if (!y?.p || y.v.tor || y.v.actual !== y.p || y.p.avisadaVpn === y.p.url || !D.origen(y.p.url)) return;
  const que = falta(d, y.p);
  if (!que) return;
  y.p.avisadaVpn = y.p.url;
  // Puede llegar antes de que la página acabe de cambiar, y ese cambio quitaría el aviso.
  const { v, p } = y,
    url = p.url;
  setTimeout(() => {
    if (p.url === url && v.actual === p && !v.w.isDestroyed()) v.avisa(...aviso(v, p, D.huesped(url), que));
  }, mandos.pausa);
}
module.exports = { mira, apunta, otra, olvida, mandos, probadas };
