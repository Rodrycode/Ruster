'use strict';
// Webs que rechazan a quien dice ser Chrome y no están en honest-sites.js: Ruster las descubre solo.
// Si una lo echa, se le dice que es Electron y se prueba otra vez, una sola. Si entra, se recuerda; si algún día deja de valer, se olvida.
const D = require('../storage/data'),
  H = require('./honest-sites'),
  V = require('./vpn'),
  { t } = require('../i18n');
const NUNCA = -1, // Ya se probó y tampoco: no se insiste hasta volver a abrir Ruster.
  PROBANDO = 1,
  AVISADA = 2, // Se ha pedido al usuario que empiece otra vez.
  VALE = 3;
/// Lo de esta vez. Las de incógnito van aparte: ni usan lo aprendido en las normales ni les dejan nada.
const nueva = () => ({ prueba: new Map(), conocidas: new Set() }),
  memoria = { normal: nueva(), privada: nueva() },
  respuestas = new Map();
const sabidas = () => D.datos().sinceras || [];
const host = u => {
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) ? x.host : '';
  } catch {
    return '';
  }
};
const sabe = (h, privada) => !privada && sabidas().includes(h);
/// ¿A esta dirección se le dice Electron? Con Tor, solo a las de serie: lo aprendido distinguiría a quien navega.
function sincera(u, { privada, tor } = {}) {
  if (H.sincera(u)) return true;
  const h = !tor && host(u);
  if (!h) return false;
  const e = memoria[privada ? 'privada' : 'normal'].prueba.get(h);
  return e > 0 || (e !== NUNCA && sabe(h, privada));
}
function recuerda(h, si) {
  const l = sabidas().filter(x => x !== h);
  if (si) l.push(h);
  D.datos().sinceras = l.slice(-200);
  D.guardar();
}

/// Un captcha también llega como 403, pero no es un rechazo: cambiar de nombre a medias lo estropea, porque lo resuelve un navegador y el
/// formulario lo manda otro. Se conocen por las cabeceras y cookies de quien los pone, o por lo que carga la página.
const DESAFIO =
    /^(cf-mitigated|x-datadome.*|x-dd-b|x-px.*|x-amzn-waf-action|x-iinfo|x-kpsdk.*|sec-if-cpt.*|x-captcha.*)$/i,
  SU_COOKIE = /(^|\s|,)(datadome|_px\w*|aws-waf-token|KP_UIDz|sec_cpt)=/i;
/// Lo que contestó la web a la página principal.
function apunta(d) {
  if (d.resourceType !== 'mainFrame' || !d.webContentsId) return;
  respuestas.delete(d.webContentsId);
  respuestas.set(d.webContentsId, {
    url: d.url.split('#')[0],
    codigo: d.statusCode,
    get: d.method === 'GET',
    desafio: Object.entries(d.responseHeaders || {}).some(
      ([k, v]) => DESAFIO.test(k) || (/^set-cookie$/i.test(k) && SU_COOKIE.test(String(v))),
    ),
  });
  if (respuestas.size > 300) respuestas.delete(respuestas.keys().next().value);
}

/// Lo último que contestó esa pestaña, si es de esa dirección.
const respuesta = (id, url) => {
  const r = respuestas.get(id);
  return r?.url === url.split('#')[0] ? r : null;
};
// Una página corta que dice que el navegador no vale. Un artículo que hable de ello no cuenta. (Sin traducir: es lo que dicen ellas.)
const QUIEN = '(navegador|browser|aplicaci[oó]n|app)',
  NO_VALE = [
    `${QUIEN}[^.]{0,60}\\b(no (es|sean?|est[áa]n?) (segur|compatible|admitid|soportad)|(is|may|might)( not|n.t) (be )?(secure|supported|compatible))`,
    '(unsupported|not supported|incompatible) browser',
    'navegador (no (segur|compatible|admitid|soportad)|incompatible)',
  ].join('|'),
  RECHAZO = `(() => {
    const t = (document.body?.innerText || '').trim();
    return t.length < 1200 && !document.querySelector('article') && new RegExp(${JSON.stringify(NO_VALE)}, 'i').test(t);
  })()`,
  CAPTCHA = `!!document.querySelector('iframe[src*=captcha],script[src*=captcha],iframe[src*=arkoselabs],script[src*=arkoselabs],script[src*="challenges.cloudflare"],script[src*=awswaf],script[src*="px-cloud"],script[src*=perimeterx],[id*=captcha],[class*=captcha]')
    || /captcha|no (eres|soy) un robot|are (you )?(a )?human|not a robot|desaf[ií]o/i.test((document.title + ' ' + (document.body?.innerText || '')).slice(0, 3000))`;
/// ¿Hay algo escrito, que se perdería al recargar?
const ESCRITO = `[...document.querySelectorAll('input,textarea')].some(e =>
    !/^(hidden|submit|button|reset|image)$/.test(e.type) && (/^(checkbox|radio)$/.test(e.type) ? e.checked !== e.defaultChecked : e.value !== e.defaultValue))
    || document.activeElement?.isContentEditable === true`;
/// Corre aparte: la web no puede notarlo. Si no contesta, se da por bueno lo que menos cambia.
const pregunta = (wc, code, siNo) =>
  Promise.race([
    wc.executeJavaScriptInIsolatedWorld(998, [{ code }]),
    new Promise(s => setTimeout(s, 3000, siNo)),
  ]).catch(() => siNo);
const OTRA_VEZ = t('web.otraVez');

/// Mira una pestaña que ha terminado de cargar.
async function mira(v, p) {
  const wc = p.vista?.webContents,
    url = p.url,
    h = host(url);
  // Desde otro país rechazan por la dirección, no por el nombre: de ahí no se aprende nada.
  if (!h || !wc || wc.isDestroyed() || v.tor || V.activa() || H.sincera(url)) return;
  const privada = !!v.privada,
    { prueba, conocidas } = memoria[privada ? 'privada' : 'normal'],
    suya = respuesta(wc.id, url),
    otraPagina = () => wc.isDestroyed() || p.url !== url;
  if (suya?.desafio) return;
  const cortado = suya?.codigo === 403 || suya?.codigo === 406,
    echa = cortado || (await pregunta(wc, RECHAZO, false));
  if (otraPagina()) return;
  const e = prueba.get(h);
  if (!echa) {
    // Una dirección que ni siquiera ha contestado no dice nada de la web.
    if (suya && suya.codigo >= 400) return;
    conocidas.add(h);
    if (!(e > 0)) return;
    if (privada || D.reservada(url)) return void prueba.set(h, VALE);
    prueba.delete(h);
    return recuerda(h, true);
  }
  if (e === NUNCA) return;
  // Si ya había contestado bien con este nombre, el 403 es por otra cosa: a mitad de una visita no se cambia.
  if (cortado && !e && !sabe(h, privada) && conocidas.has(h)) return;
  if (cortado && (await pregunta(wc, CAPTCHA, true))) return;
  const recarga = suya?.get && !(await pregunta(wc, ESCRITO, true));
  if (otraPagina()) return;
  // Enviar dos veces un formulario podría repetir un pago: solo se vuelve a pedir lo que se pidió sin más.
  if (!e && sabe(h, privada)) {
    recuerda(h, false);
    prueba.set(h, NUNCA);
    if (recarga) wc.reload();
    return;
  }
  if (!e) {
    prueba.set(h, PROBANDO);
    return recarga ? wc.reload() : v.avisa(OTRA_VEZ);
  }
  // En un acceso por pasos, recargar enseña el mismo rechazo aunque ya valga: hay que empezar de nuevo.
  if (e === PROBANDO && !cortado) {
    prueba.set(h, AVISADA);
    return v.avisa(OTRA_VEZ);
  }
  prueba.set(h, NUNCA);
}
/// Al borrar el historial.
function olvida() {
  D.datos().sinceras = [];
  memoria.normal = nueva();
}
/// Al cerrar la última ventana privada.
const olvidaPrivadas = () => void (memoria.privada = nueva());
module.exports = { sincera, apunta, respuesta, mira, olvida, olvidaPrivadas };
