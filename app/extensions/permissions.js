'use strict';
// Qué podrá hacer una extensión y qué no le va a funcionar en Ruster, dicho para que se entienda. Lo que falta está medido en Electron 45.
const DICE = {
  tabs: 'Ver qué páginas tienes abiertas',
  webNavigation: 'Ver qué páginas visitas',
  cookies: 'Leer y cambiar las cookies de las webs donde actúa',
  clipboardRead: 'Leer lo que has copiado',
  clipboardWrite: 'Cambiar lo que has copiado',
  downloads: 'Descargar archivos',
  notifications: 'Enseñar notificaciones',
  geolocation: 'Saber dónde estás',
  management: 'Ver tus otras extensiones',
  topSites: 'Ver las webs que más visitas',
};
const BLOQUEO = 'bloquear anuncios y peticiones (de eso se encarga el escudo)',
  FALTA = {
    // Medido: Electron deja mandar al escudo, y lo que pidan bloquear las extensiones no cuenta.
    declarativeNetRequest: BLOQUEO,
    declarativeNetRequestWithHostAccess: BLOQUEO,
    webRequest: BLOQUEO,
    bookmarks: 'los marcadores',
    history: 'el historial',
    sessions: 'recuperar pestañas cerradas',
    identity: 'entrar con la cuenta de Google del navegador (con la de una web, sí)',
    // Electron no se lo permite. Una VPN puede abrirse y no estar protegiendo nada: hay que decirlo.
    proxy: 'cambiar por dónde sale tu conexión: si es una VPN, no te protege',
    privacy: 'cambiar los ajustes de privacidad',
    browsingData: 'borrar tus datos de navegación',
    tabGroups: 'los grupos de pestañas',
    userScripts: 'los guiones que añadas tú',
    tts: 'leer en voz alta',
    fontSettings: 'cambiar las letras',
    search: 'buscar con tu buscador',
    nativeMessaging: 'hablar con otros programas del equipo',
    debugger: 'depurar páginas',
    tabCapture: 'grabar una pestaña',
    desktopCapture: 'grabar la pantalla',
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
  if (todas) puede.push('Leer y cambiar todo lo que ves y escribes en todas las webs, contraseñas incluidas');
  else if (casas.length)
    puede.push(
      `Leer y cambiar lo que ves y escribes en ${casas.slice(0, 4).join(', ')}${casas.length > 4 ? ` y ${casas.length - 4} más` : ''}`,
    );
  for (const x of p) if (Object.hasOwn(DICE, x) && !puede.includes(DICE[x])) puede.push(DICE[x]);
  const falta = [...new Set(p.filter(x => Object.hasOwn(FALTA, x)).map(x => FALTA[x]))];
  // En Chrome, pulsar su icono le da la página abierta. Electron no lo hace: sin una web en su manifiesto, solo puede capturarla.
  if (!w.length && p.includes('activeTab')) {
    puede.push('Capturar la página abierta cuando pulses su icono');
    falta.push('cambiar la página abierta');
  }
  return { puede, falta };
}
/// Si no se puede instalar, por qué.
function rechazo(m) {
  if (m.theme) return 'Los temas de Chrome no se pueden usar en Ruster';
  if (m.app) return 'Las aplicaciones de Chrome no se pueden usar en Ruster';
  if (m.manifest_version !== 3) return 'Es de un formato antiguo (Manifest V2), que Chrome tampoco admite ya';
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
