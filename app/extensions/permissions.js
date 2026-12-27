'use strict';
// Qué podrá hacer una extensión y qué no le va a funcionar en Ruster, dicho para que se entienda. Lo que falta está medido en Electron 45.
const { t } = require('../i18n');
const DICE = {
  tabs: t('permisosExtension.tabs'),
  webNavigation: t('permisosExtension.webNavigation'),
  cookies: t('permisosExtension.cookies'),
  clipboardRead: t('permisosExtension.clipboardRead'),
  clipboardWrite: t('permisosExtension.clipboardWrite'),
  downloads: t('permisosExtension.downloads'),
  notifications: t('permisosExtension.notifications'),
  geolocation: t('permisosExtension.geolocation'),
  management: t('permisosExtension.management'),
  topSites: t('permisosExtension.topSites'),
};
const BLOQUEO = t('permisosExtension.falta.bloqueo'),
  FALTA = {
    // Medido: Electron deja mandar al escudo, y lo que pidan bloquear las extensiones no cuenta.
    declarativeNetRequest: BLOQUEO,
    declarativeNetRequestWithHostAccess: BLOQUEO,
    webRequest: BLOQUEO,
    bookmarks: t('permisosExtension.falta.bookmarks'),
    history: t('permisosExtension.falta.history'),
    sessions: t('permisosExtension.falta.sessions'),
    identity: t('permisosExtension.falta.identity'),
    // Electron no se lo permite. Una VPN puede abrirse y no estar protegiendo nada: hay que decirlo.
    proxy: t('permisosExtension.falta.proxy'),
    privacy: t('permisosExtension.falta.privacy'),
    browsingData: t('permisosExtension.falta.browsingData'),
    tabGroups: t('permisosExtension.falta.tabGroups'),
    userScripts: t('permisosExtension.falta.userScripts'),
    tts: t('permisosExtension.falta.tts'),
    fontSettings: t('permisosExtension.falta.fontSettings'),
    search: t('permisosExtension.falta.search'),
    nativeMessaging: t('permisosExtension.falta.nativeMessaging'),
    debugger: t('permisosExtension.falta.debugger'),
    tabCapture: t('permisosExtension.falta.tabCapture'),
    desktopCapture: t('permisosExtension.falta.desktopCapture'),
  };
const TODAS = /^(<all_urls>|\*:\/\/\*\/\*|https?:\/\/\*\/\*)$/;
const todas = x => TODAS.test(x);
/// Las webs donde puede actuar: las que pide y las de sus guiones.
const sitios = m => [
  ...new Set([
    ...(m.host_permissions || []),
    ...(m.content_scripts || []).flatMap(x => x.matches || []),
    ...(m.permissions || []).filter(x => /^<all_urls>$|:\/\//.test(x)),
  ]),
];
const pide = m => [...new Set([...(m.permissions || []), ...sitios(m)])].sort();
/// Lo que pide `b` y no tenía `a`.
const deMas = (a, b) => {
  const s = new Set(a);
  // Tener todas las webs sin cifrar no es tener también las cifradas.
  return s.has('<all_urls>') || s.has('*://*/*') || (s.has('http://*/*') && s.has('https://*/*'))
    ? b.filter(x => !s.has(x) && !/:\/\//.test(x))
    : b.filter(x => !s.has(x));
};
function explica(m) {
  const w = sitios(m),
    p = m.permissions || [],
    casas = [...new Set(w.map(x => /^[^:]+:\/\/([^/]*)/.exec(x)?.[1].replace(/^\*\./, '')).filter(Boolean))],
    todas = w.some(x => TODAS.test(x)),
    puede = [];
  if (todas) puede.push(t('permisosExtension.todasLasWebs'));
  else if (casas.length)
    puede.push(
      casas.length > 4
        ? t('permisosExtension.estasWebsYMas', { webs: casas.slice(0, 4).join(', '), n: casas.length - 4 })
        : t('permisosExtension.estasWebs', { webs: casas.join(', ') }),
    );
  for (const x of p) if (Object.hasOwn(DICE, x) && !puede.includes(DICE[x])) puede.push(DICE[x]);
  const falta = [...new Set(p.filter(x => Object.hasOwn(FALTA, x)).map(x => FALTA[x]))];
  // En Chrome, pulsar su icono le da la página abierta. Electron no lo hace: sin una web en su manifiesto, solo puede capturarla.
  if (!w.length && p.includes('activeTab')) {
    puede.push(t('permisosExtension.capturar'));
    falta.push(t('permisosExtension.falta.activeTab'));
  }
  return { puede, falta };
}
/// Si no se puede instalar, por qué.
function rechazo(m) {
  if (m.theme) return t('permisosExtension.temas');
  if (m.app) return t('permisosExtension.aplicaciones');
  if (m.manifest_version !== 3) return t('permisosExtension.antigua');
  return '';
}

/// Si un patrón de Chrome («*://*.web.com/*») vale para una dirección.
function casa(patron, url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(u.protocol)) return false;
  if (patron === '<all_urls>') return true;
  const m = /^(\*|https?):\/\/(\*|(?:\*\.)?[^/*]+)(\/.*)$/.exec(patron);
  if (!m || (m[1] !== '*' && m[1] + ':' !== u.protocol)) return false;
  const h = m[2].replace(/:\*?\d*$/, '');
  if (h !== '*' && (h.startsWith('*.') ? !('.' + u.hostname).endsWith(h.slice(1)) : h !== u.hostname)) return false;
  const e = m[3].split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`^${e.join('.*')}$`, 's').test(u.pathname + u.search);
}
module.exports = { casa, deMas, explica, pide, rechazo, sitios, todas };
