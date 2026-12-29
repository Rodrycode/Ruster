'use strict';
// El escudo en marcha: qué se bloquea en cada pestaña y la puesta al día de las listas.
const fs = require('fs'),
  path = require('path'),
  { Worker } = require('worker_threads');
const { motor, version } = require('./engine'),
  L = require('./lists'),
  { enSuLugar, delReproductor } = require('./decoys'),
  D = require('../storage/data'),
  P = require('../profiles/profiles'),
  { conCalma } = require('../profiles/locks');
const TIPOS = {
  subFrame: 'subdocument',
  stylesheet: 'stylesheet',
  script: 'script',
  image: 'image',
  font: 'font',
  object: 'object',
  xhr: 'xmlhttprequest',
  ping: 'ping',
  cspReport: 'csp_report',
  media: 'media',
  webSocket: 'websocket',
};
const NADA = '{"fijos":[],"criba":[],"genericas":false,"apagado":true}';
let m,
  enMarcha = null;
/// Las listas se bajan una vez para todos los perfiles, salvo que en este se haya cambiado lo de las cookies: entonces son otras.
const carpeta = () => {
    if (!P.actual()) return P.raiz();
    const suyas = D.datos().sinCookies !== false;
    return (L.leeEstado(P.raiz()).cookies !== false) === suyas ? P.raiz() : D.carpeta();
  },
  bajadas = () => path.join(carpeta(), 'escudo.motor');
let abierto = { f: '', t: 0 };
/// Abre las bajadas si no son las que ya están puestas: otro perfil puede haberlas actualizado.
function ponBajadas() {
  const f = bajadas(),
    t = edad(f);
  if (!t || (abierto.f === f && abierto.t === t)) return;
  // Instancia nueva: la memoria de WebAssembly no encoge.
  const n = motor();
  if (!n.abrir(fs.readFileSync(f))) throw Error('las listas nuevas no se abren');
  m = n;
  abierto = { f, t };
}
const edad = f => {
  try {
    return fs.statSync(f).mtimeMs;
  } catch {
    return 0;
  }
};

function iniciar() {
  const suyas = bajadas(),
    serie = path.join(__dirname, 'filters.dat');
  m = motor();
  let bien = false;
  // Las de serie son más nuevas que las bajadas si se acaba de actualizar Ruster.
  for (const f of edad(suyas) > edad(serie) ? [suyas, serie] : [serie, suyas]) {
    try {
      const t = edad(f);
      if (m.abrir(fs.readFileSync(f))) {
        bien = true;
        abierto = { f, t };
        break;
      }
    } catch {}
  }
  if (!bien) console.error('El escudo no tiene listas todavía');
  setTimeout(vigila, 60e3);
  setInterval(vigila, 10 * 60e3);
}

/// Nadie usa el navegador: cinco minutos sin tocar el equipo o diez con otra ventana delante, y sin nada sonando.
let detras = Date.now();
function libre() {
  const { powerMonitor, BrowserWindow, webContents } = require('electron');
  if (BrowserWindow.getFocusedWindow()) detras = 0;
  else detras ||= Date.now();
  if (powerMonitor.isOnBatteryPower() || webContents.getAllWebContents().some(w => w.isCurrentlyAudible()))
    return false;
  return powerMonitor.getSystemIdleTime() > 300 || (!!detras && Date.now() - detras > 600e3);
}
function vigila() {
  const l = libre();
  try {
    if (P.hay() && edad(bajadas()) > edad(path.join(__dirname, 'filters.dat'))) ponBajadas();
  } catch (e) {
    console.error('Listas del escudo:', e.message);
  }
  if (D.datos().listasSolas === false || !require('electron').net.isOnline() || !L.toca(L.leeEstado(carpeta()), l))
    return;
  actualizar().catch(e => console.error('Listas del escudo:', e.message));
}
/// Pone las listas al día. Se preparan en otro hilo y el escudo no se apaga mientras tanto.
const actualizar = () => {
  if (!enMarcha) {
    enMarcha = conCalma(path.join(carpeta(), 'escudo.candado'), hazlo)
      .then(
        r => {
          di('al-dia');
          return r;
        },
        e => {
          di('mal');
          throw e;
        },
      )
      .finally(() => {
        enMarcha = null;
      });
    di('va');
  }
  return enMarcha;
};
/// Cómo van las listas, para el escudo de la barra: «va», «al-dia», «mal» o nada. El resultado se queda hasta que se haya podido ver: diez segundos con Ruster delante.
let aviso = '',
  oye = () => {},
  relojAviso;
function di(t) {
  aviso = t;
  oye();
  clearInterval(relojAviso);
  if (!t || t === 'va') return;
  let n = 0;
  relojAviso = setInterval(() => {
    if (require('electron').BrowserWindow.getFocusedWindow() && ++n >= 10) di('');
  }, 1000);
}
async function hazlo() {
  const c = carpeta(),
    destino = bajadas();
  // Otro perfil las acaba de poner al día mientras este esperaba.
  if (P.hay() && Date.now() - (L.leeEstado(c).mirado || 0) < 60e3) {
    const antes = m;
    ponBajadas();
    return { cambia: m !== antes, cuantas: L.leeEstado(c).cuantas };
  }
  L.guardaEstado(c, { ...L.leeEstado(c), intento: Date.now() });
  // Con la red de Chromium, en una sesión aparte y sin cookies: la de Node fallaba a veces con varias listas a la vez.
  const s = require('electron').session.fromPartition('listas');
  await require('../network/proxy').aplica(s);
  await require('../network/vpn').listo();
  const { listas, cambia, estado } = await L.bajar(
    (u, o) => s.fetch(u, { ...o, credentials: 'omit', cache: 'no-store' }),
    c,
    { cookies: D.datos().sinCookies !== false, version: version() },
  );
  if (cambia || !fs.existsSync(destino)) {
    await new Promise((si, no) => {
      const h = new Worker(path.join(__dirname, 'engine.js'), { workerData: { destino, listas } });
      h.on('message', r => (r === 'bien' ? si() : no(Error(r))));
      h.on('error', no);
    });
    ponBajadas();
    estado.cambiado = Date.now();
  } else {
    const t = new Date();
    if (abierto.f !== destino) ponBajadas();
    fs.utimesSync(destino, t, t);
    abierto.t = edad(destino);
  }
  L.guardaEstado(c, { ...estado, cookies: D.datos().sinCookies !== false });
  return { cambia, cuantas: estado.cuantas };
}
const estadoListas = () => {
  const { mirado, cuantas, deBrave } = L.leeEstado(carpeta());
  return { mirado, cuantas, deBrave, ahora: !!enMarcha };
};

/// Encendido salvo en bancos, sitios oficiales, pagos, alojamiento y reproductores, y donde el usuario diga otra cosa.
function encendido(url) {
  const o = D.origen(url);
  if (!o) return false;
  if (deMomento.has(o)) return deMomento.get(o);
  const l = D.deLista(url);
  if (l && l.modo !== 'normal') return l.escudo !== false; // En las de incógnito o Tor manda lo que diga su lista.
  const d = D.datos();
  return m.delicada(D.huesped(url)) ? d.conEscudo.includes(o) : !d.sinEscudo.includes(o);
}
/// Lo cambiado en una ventana privada o de Tor no se escribe en ningún sitio: dura lo que ellas.
const deMomento = new Map();
function cambiar(url, privada) {
  const o = D.origen(url);
  if (!o) return;
  if (privada) return void deMomento.set(o, !encendido(url));
  deMomento.delete(o);
  const l = D.deLista(url);
  if (l && l.modo !== 'normal') {
    D.datos().listaMayores = D.mayores().map(x => (x === l ? { ...x, escudo: l.escudo === false } : x));
    return D.guardar();
  }
  const d = D.datos(),
    k = m.delicada(D.huesped(url)) ? 'conEscudo' : 'sinEscudo';
  d[k] = d[k].includes(o) ? d[k].filter(x => x !== o) : [...d[k], o];
  D.guardar();
}
/// Buscadores: sus anuncios van en la propia web, y ahí se quitan enteros o se dejan enteros, según el ajuste. A medias, la página queda rota.
const BUSCADOR =
  /^https?:\/\/((www\.)?google(\.[a-z]{2,3}){1,2}\/(search|webhp|[?#]|$)|((www|cn)\.)?bing\.com\/|((www|html|lite|noai|safe)\.)?duckduckgo\.com\/|search\.brave\.com\/|(www\.)?ecosia\.org\/|([a-z-]+\.)?search\.(yahoo|aol)\.com\/|(www\.)?(startpage|qwant|ask|swisscows)\.com\/|(www\.)?(yandex|ya)(\.[a-z]{2,3}){1,2}\/(search|images|video|$))/i;
const buscador = u => BUSCADOR.test(u);
/// De dónde vienen los anuncios de los buscadores. Los rastreadores se siguen cortando.
const ANUNCIANTES =
  /(^|\.)(google(\.[a-z]{2,3}){1,2}|googlesyndication\.com|googleadservices\.com|syndicatedsearch\.goog|doubleclick\.net|gstatic\.com|googleusercontent\.com|bing\.com|bing\.net|yimg\.com|yandex\.net)$/i;
/// Lo que a las listas les falta.
const RESTOS = {
  'ecosia.org': [
    '[data-test-id="web-fullwidth-product-ads"]',
    '[data-test-id="mainline-result-ad"]',
    '[data-test-id^="fullwidth-product-ads"]',
    '[data-test-id="ad-text-result"]',
    '.product-ads-carousel',
  ],
  'yahoo.com': ['ol.searchCenterTopAds', 'ol.searchCenterBottomAds', 'ol.searchRightTopAds', 'ol.searchRightBottomAds'],
  'startpage.com': ['iframe[name*="/sp/acl?"]'],
};
const muestra = pagina => D.datos().patrocinados === true && buscador(pagina);
/// El aviso de cookies de Google no guarda lo que eliges si no puede mandar su registro, y sin eso no se pasa a la web que hay detrás.
const AVISO_GOOGLE = /^https:\/\/consent\.(google(\.[a-z]{2,3}){1,2}|youtube\.com)\//;
/// ¿Se rechaza solo? Con el escudo apagado en esa web, no: ahí elige quien navega.
const rechaza = pagina => D.datos().rechazaGoogle !== false && AVISO_GOOGLE.test(pagina) && encendido(pagina);
/// Vacío, pasa; «-», se corta; otra cosa, la dirección de la pieza inofensiva que va en su lugar.
const decide = (url, pagina, tipo) => {
  if (url.startsWith('https://play.google.com/log?') && AVISO_GOOGLE.test(pagina)) return '';
  if (tipo === 'mainFrame' || !encendido(pagina)) return '';
  if (tipo !== 'ping' && muestra(pagina)) {
    const h = D.huesped(url);
    if (h === D.huesped(pagina) || ANUNCIANTES.test(h)) return '';
  }
  if (delReproductor(url, tipo)) return '';
  const r = m.decide(url, pagina, TIPOS[tipo] || 'other');
  return (r === '-' && enSuLugar(url, tipo)) || r;
};
/// Los retoques de las listas para esta web: quitan el anuncio desde dentro. YouTube lleva el suyo.
function guion(pagina, marco) {
  if (
    !/^https?:/.test(marco) ||
    !encendido(pagina) ||
    muestra(pagina) ||
    /^https?:\/\/([^/]+\.)?youtube(-nocookie)?\.com[/:]/.test(marco)
  )
    return '';
  try {
    return m.visual({ t: 'guion', u: marco });
  } catch {
    return '';
  }
}
function visual(pregunta, pagina, marco) {
  // Cuando la página entera es el aviso, esconderlo la deja en blanco y no se puede pasar: así se quedaba YouTube Music.
  if (!encendido(pagina) || AVISO_GOOGLE.test(pagina)) return NADA;
  try {
    const p = JSON.parse(pregunta),
      s = m.visual({ t: String(p.t), u: marco, c: p.c || [], i: p.i || [] });
    if (!buscador(pagina)) return s;
    const r = JSON.parse(s);
    if (muestra(pagina)) {
      r.fijos = (r.fijos || []).filter(x => /cookie|consent|gdpr|ccpa/i.test(x));
      r.criba = [];
      r.genericas = false;
    } else {
      r.entera = true;
      if (p.t === 'web')
        for (const k in RESTOS) if (('.' + D.huesped(marco)).endsWith('.' + k)) r.criba.push(...RESTOS[k]);
    }
    return JSON.stringify(r);
  } catch {
    return NADA;
  }
}
module.exports = {
  avisoListas: () => aviso,
  alAvisar: f => {
    oye = f;
  },
  iniciar,
  actualizar,
  estadoListas,
  encendido,
  cambiar,
  olvida: () => deMomento.clear(),
  buscador,
  rechaza,
  decide,
  guion,
  visual,
  delicada: u => m.delicada(D.huesped(u)),
};
