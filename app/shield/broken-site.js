'use strict';
// ¿Ha estropeado el escudo esta web? Antes de decirlo hay que estar seguro, y para eso no basta con que se vea mal: muchas van mal solas.
// Si una página parece rota, se abre dos veces a escondidas en una sesión limpia: sin escudo y con él. Solo si sin él va bien y con él falla,
// y en la pestaña sigue fallando, sale el aviso. Con Tor no se hace: abrirla sin escudo diría más de la cuenta.
const { BrowserWindow, session } = require('electron'),
  path = require('path'),
  D = require('../storage/data'),
  E = require('./shield'),
  P = require('../network/proxy'),
  { t } = require('../i18n'),
  { sincera } = require('../network/honest-sites'),
  { idiomas } = require('../network/languages'),
  V = require('../windows/window'),
  { Ventana } = V;
const ensayos = new Map(),
  hechos = new Map(),
  callados = new Set();
let numero = 1,
  cadena = Promise.resolve(),
  mandos = {};

/// Lo que se ve en la página, sin contar avisos de cookies, ventanas encima ni marcos de otros. Corre aparte: la web no puede notarlo ni cambiarlo.
const MIDE = `(() => {
  const an = innerWidth, al = innerHeight, b = document.body; if (!b) return { texto: 0, media: 0, mandos: 0, hojas: 0, muro: false, velo: false, url: location.href, listo: document.readyState };
  const AVISO = /cookie|consent|gdpr|cmp-|onetrust|didomi|newsletter|advert|sponsor|(^|[ _-])ads?([ _-]|$)/i, visto = new Map();
  const ve = e => !e.checkVisibility || e.checkVisibility({ visibilityProperty: true, opacityProperty: true, checkOpacity: true, checkVisibilityCSS: true });
  const cuenta = e => { if (!e || e === b || e === document.documentElement) return true; if (visto.has(e)) return visto.get(e); let r; if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|DIALOG)$/.test(e.tagName) || AVISO.test(e.id + ' ' + (e.getAttribute('class') || ''))) r = false; else if (getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().height < al * .9) r = false; else r = cuenta(e.parentElement); visto.set(e, r); return r };
  let texto = 0, n = 0; const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
  while (w.nextNode() && n < 9000) { const t = w.currentNode.data.trim(); if (!t) continue; n++; const p = w.currentNode.parentElement; if (p && cuenta(p) && ve(p) && p.getClientRects().length) texto += t.length }
  let media = 0; for (const e of [...document.querySelectorAll('img,video,canvas,svg,object,embed,iframe')].slice(0, 400)) { const r = e.getBoundingClientRect(); if (r.width < 40 || r.height < 40 || !ve(e) || !cuenta(e) || e.tagName === 'IMG' && !e.naturalWidth) continue; media += Math.min(r.width, an) * Math.min(r.height, al) / (an * al) }
  const mandos = [...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea')].slice(0, 1500).filter(e => e.getClientRects().length && ve(e) && cuenta(e)).length;
  // Un muro: «desactiva el bloqueador», encima de la página o en lugar de ella. Un artículo que hable de bloqueadores no lo es.
  const B = '(ad ?-?block\\\\w*|ad ?-?blocker|bloqueador(es)?( de (anuncios|publicidad))?|adblock)', Q = '(desactiv\\\\w*|deshabilit\\\\w*|inhabilit\\\\w*|disabl\\\\w*|turn(ed)? off|paus[ae]\\\\w*|whitelist|allowlist|lista blanca|detect\\\\w*)', M = new RegExp(B + '[^.!?]{0,90}' + Q + '|' + Q + '[^.!?]{0,90}' + B, 'i');
  let muro = false, velo = false; const encima = new Set(); for (const [x, y] of [[.5, .5], [.5, .35], [.5, .65], [.2, .5], [.8, .5]]) for (let e = document.elementFromPoint(an * x, al * y); e && e !== b && e !== document.documentElement; e = e.parentElement) if (getComputedStyle(e).position === 'fixed' || e.tagName === 'DIALOG') encima.add(e);
  for (const e of encima) { const r = e.getBoundingClientRect(), t = (e.innerText || '').trim(), g = r.width * r.height / (an * al); if (g > .12 && t.length < 1500 && M.test(t)) muro = true;
    if (g > .95 && t.length < 30 && !e.querySelector('img,video,canvas,input,button,iframe,svg') && /rgba?\\([^)]*\\)/.test(getComputedStyle(e).backgroundColor)) { const a = /rgba\\([^)]*, ?([\\d.]+)\\)/.exec(getComputedStyle(e).backgroundColor); if (!a || +a[1] > .3) velo = true } }
  if (!muro && b.innerText.trim().length < 1200 && M.test(b.innerText) && !document.querySelector('article')) muro = true;
  // Sin estilos: ni una sola cosa colocada, y el margen con el que nacen todas las páginas.
  const pelada = getComputedStyle(b).marginLeft === '8px' && ![b, ...b.querySelectorAll('*')].slice(0, 500).some(e => { if (/^(svg|path|video|iframe|input|button|select|textarea)$/i.test(e.tagName)) return false; const s = getComputedStyle(e); return /flex|grid/.test(s.display) || s.float !== 'none' || s.position !== 'static' });
  return { texto, media, mandos, pelada, hojas: document.styleSheets.length, enlazadas: document.querySelectorAll('link[rel~=stylesheet]').length, muro, velo, url: location.href, listo: document.readyState };
})()`;
const mide = wc =>
  Promise.race([
    wc.executeJavaScriptInIsolatedWorld(998, [{ code: MIDE }]),
    new Promise(s => setTimeout(s, 5000, null)),
  ]).catch(() => null);

/// Qué tiene de raro. Nada, en casi todas.
function sospecha(m, p) {
  if (!m || m.listo === 'loading') return '';
  if (m.muro) return 'muro';
  if (m.velo) return 'velo';
  if (m.texto < 200 && m.media < 0.12 && m.mandos < 8) return 'vacia';
  if (m.pelada && m.enlazadas && p?.cortados) return 'estilo';
  return (p?.insiste || 0) >= 2 && p.cortados ? 'insiste' : '';
}
/// Comparada con la misma página sin escudo, ¿le falta algo gordo?
function peor(q, m, sin) {
  if (!m || !sin) return false;
  if (q === 'muro') return m.muro && !sin.muro && sin.texto >= 200;
  if (sin.muro) return false;
  if (q === 'velo') return m.velo && !sin.velo && sin.texto >= 200;
  if (q === 'vacia')
    return (
      m.texto < 200 &&
      (sin.texto >= Math.max(400, m.texto * 4 + 200) || (sin.media >= 0.35 && m.media < 0.05 && sin.mandos >= m.mandos))
    );
  if (q === 'estilo') return m.pelada && !sin.pelada && sin.texto >= 200;
  return (
    (sin.texto >= m.texto * 1.6 && sin.texto - m.texto >= 800) ||
    (sin.mandos >= m.mandos * 1.6 && sin.mandos - m.mandos >= 20)
  );
}
/// Direcciones de un solo uso o con claves dentro: abrirlas otra vez podría gastarlas.
const intocable = u => {
  try {
    const x = new URL(u);
    return (
      !!x.username ||
      /(token|code|key|auth|session|sid|pass|clave|firma|signature|confirm|verif|otp|nonce|ticket|unsubscribe|logout|baja)/i.test(
        x.search,
      ) ||
      /\/(logout|salir|unsubscribe|confirm|verify|activate|reset)\b/i.test(x.pathname)
    );
  } catch {
    return true;
  }
};
const misma = (a, b) => {
  try {
    const x = new URL(a),
      y = new URL(b);
    return (
      x.host.replace(/^www\./, '') === y.host.replace(/^www\./, '') &&
      x.pathname.replace(/\/$/, '') === y.pathname.replace(/\/$/, '')
    );
  } catch {
    return false;
  }
};

/// Abre la página donde nadie la ve, sin cookies ni sonido, y la mide. `modo`: 'con' escudo, 'sin' sus cortes o 'limpio', sin nada de nada.
async function ensaya(url, modo, [width, height], para) {
  const s = session.fromPartition('ensayo-' + Date.now() + '-' + numero++);
  await P.aplica(s);
  s.setUserAgent(mandos.ua || s.getUserAgent(), idiomas());
  s.setPermissionRequestHandler((_, k, f) => f(false));
  s.setPermissionCheckHandler(() => false);
  s.on('will-download', e => e.preventDefault());
  mandos.piezas?.(s);
  s.webRequest.onBeforeSendHeaders((d, sigue) => {
    mandos.nombra?.(d.url, d.requestHeaders);
    sigue({ requestHeaders: d.requestHeaders });
  });
  s.webRequest.onBeforeRequest((d, sigue) => {
    if (d.resourceType === 'mainFrame' || !/^(https?|wss?):/.test(d.url)) return sigue({});
    if (d.resourceType === 'ping' || d.resourceType === 'cspReport' || d.resourceType === 'media')
      return sigue({ cancel: true });
    const q = modo === 'con' ? E.decide(d.url, url, d.resourceType) : '';
    sigue(!q ? {} : q === '-' ? { cancel: true } : { redirectURL: mandos.pieza(q) });
  });
  const w = new BrowserWindow({
      show: false,
      width,
      height,
      focusable: false,
      skipTaskbar: true,
      webPreferences: {
        session: s,
        offscreen: true,
        backgroundThrottling: false,
        preload: path.join(__dirname, '../preload.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        nodeIntegrationInSubFrames: true,
        autoplayPolicy: 'user-gesture-required',
      },
    }),
    wc = w.webContents;
  if (modo !== 'con') ensayos.set(wc.id, modo);
  wc.setAudioMuted(true);
  P.webrtc(wc);
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wc.setFrameRate?.(5);
  try {
    const fin = new Promise(z => {
        wc.once('did-stop-loading', z);
        setTimeout(z, 15000);
      }),
      mal = await Promise.race([
        wc.loadURL(url).then(
          () => 0,
          e => e.errno !== -3,
        ),
        fin,
      ]);
    if (mal === true || para()) return null;
    await fin;
    await new Promise(z => setTimeout(z, mandos.asienta ?? 3500));
    if (para() || wc.isDestroyed()) return null;
    const m = await mide(wc);
    return m && misma(m.url, url) ? m : null;
  } catch {
    return null;
  } finally {
    ensayos.delete(wc.id);
    if (!w.isDestroyed()) w.destroy();
    s.clearStorageData().catch(() => {});
  }
}

/// Mira una pestaña que ha terminado de cargar.
function mira(v, p) {
  const wc = p.vista?.webContents,
    url = p.url,
    o = D.origen(url),
    n = (p.vuelta = (p.vuelta || 0) + 1);
  clearTimeout(p.relojRota);
  // Las páginas de acceso no se prueban: abrirlas otra vez a escondidas parecería un intento de entrar.
  if (!o || !wc || v.tor || v.web || v.emergente || p.rota || sincera(url)) return;
  const fuera = () => wc.isDestroyed() || p.vuelta !== n || p.url !== url || !E.encendido(url),
    vale = () => !E.buscador(url) && !callados.has(o) && !(D.datos().sinAvisoRota || []).includes(o) && !intocable(url);
  if (!E.encendido(url) || !vale()) return;
  p.relojRota = setTimeout(async () => {
    if (fuera()) return;
    if (v.actual !== p) {
      p.porMirar = true;
      return;
    } // Se mira cuando se vea.
    const q = sospecha(await mide(wc), p);
    if (!q || fuera()) return;
    // Otra vez, por si solo iba lenta.
    await new Promise(s => setTimeout(s, mandos.espera ?? 5000));
    const m = await mide(wc);
    if (fuera() || sospecha(m, p) !== q) return;
    const k = o + new URL(url).pathname;
    cadena = cadena
      .then(async () => {
        const t = hechos.get(k);
        if (fuera() || (t && Date.now() - t < 600e3 && q !== 'insiste')) return;
        const z = v.sitioDe(p),
          tam = [Math.max(400, z.width), Math.max(400, z.height)],
          modo = q === 'muro' || !p.cortados ? 'limpio' : 'sin';
        const sin = await ensaya(url, modo, tam, fuera);
        // Solo cuenta como mirada si el ensayo ha llegado al final: a medias, le toca al siguiente.
        if (fuera()) return;
        hechos.set(k, Date.now());
        if (hechos.size > 300) hechos.delete(hechos.keys().next().value);
        if (!peor(q, m, sin)) return;
        const con = await ensaya(url, 'con', tam, fuera),
          ya = fuera() ? null : await mide(wc);
        if (fuera()) return void hechos.delete(k);
        if (!peor(q, con, sin) || !peor(q, ya, sin) || !vale()) return;
        p.rota = q;
        v.colocaBanda();
      })
      .catch(e => console.error('Aviso de web rota:', e.message));
  }, mandos.quieta ?? 4000);
}
/// «Recargar»: la web pasa a las excepciones del escudo y se vuelve a cargar entera.
function arregla(v) {
  const p = v.actual;
  if (!p?.rota) return;
  p.rota = '';
  v.colocaBanda();
  if (E.encendido(p.url)) E.cambiar(p.url, !!v.privada);
  v.recarga(true);
  v.avisa(t('webRota.apagado'));
}
/// Cerrado el aviso, no vuelve a salir en esa web. De las privadas solo se recuerda hasta cerrar Ruster.
function deja(v) {
  const p = v.actual,
    o = D.origen(p?.url || '');
  if (!p) return;
  p.rota = '';
  v.colocaBanda();
  callados.add(o);
  if (o && !v.privada && !D.reservada(p.url)) {
    const d = D.datos();
    d.sinAvisoRota = [...(d.sinAvisoRota || []).filter(x => x !== o), o].slice(-200);
    D.guardar();
  }
  v.wc?.focus();
}
Ventana.alParar = mira;
Ventana.alVer = (v, p) => {
  if (p.porMirar) {
    p.porMirar = false;
    mira(v, p);
  }
};
module.exports = {
  arregla,
  deja,
  mira,
  sospecha,
  peor,
  intocable,
  mide,
  esEnsayo: wc => ensayos.get(wc.id) || '',
  inicia: x => Object.assign(mandos, x),
  mandos,
  ensaya,
};
