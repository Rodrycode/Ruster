'use strict';
// Lo que lleva cada sesión, la normal y las privadas: nombre, escudo, permisos, descargas y páginas de Ruster.
const { desktopCapturer, protocol } = require('electron');
const AV = require('../downloads/media-finder'),
  D = require('../storage/data'),
  E = require('../shield/shield'),
  G = require('../downloads/downloads'),
  L = require('./learned-sites'),
  { correctores, idiomas } = require('./languages'),
  { t } = require('../i18n'),
  F = require('./vpn-refused'),
  C = require('./https'),
  Y = require('../windows/devices'),
  H = require('../shield/phishing'),
  P = require('./proxy'),
  R = require('./vpn'),
  T = require('./tor'),
  S = require('../shield/decoys'),
  { CHROME, nombra, conPistas } = require('./user-agent'),
  { libre, clavePermiso, permiso } = require('../windows/permissions'),
  { deWC } = require('../windows/window'),
  { cuentas, movil, movilFin } = require('../windows/passkeys'),
  { interna } = require('../pages/serve'),
  { paginaDe } = require('../shield/request-page');
const MAC = process.platform === 'darwin',
  WAYLAND = process.platform === 'linux' && process.env.XDG_SESSION_TYPE === 'wayland';
protocol.registerSchemesAsPrivileged([
  { scheme: 'ruster', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  {
    scheme: 'ruster-pieza',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, bypassCSP: true },
  },
]);
// Lo que el escudo pone en lugar de lo bloqueado. Una dirección data: la frenaría la política de seguridad de la web, y con ella la web se rompe.
// Los nombres cambian en cada arranque: así una página no puede preguntar por ellos para saber qué navegador es.
const piezas = new Map(),
  nombrePieza = new Map();
const pieza = d => {
  let n = nombrePieza.get(d);
  if (!n) {
    n = require('crypto').randomUUID();
    nombrePieza.set(d, n);
    piezas.set(n, d);
  }
  return `ruster-pieza://${n}/`;
};
function daPieza(r) {
  const d = piezas.get(new URL(r.url).hostname),
    m = d && /^data:([^;,]+);base64,(.*)$/s.exec(d);
  if (!m) return new Response('', { status: 404 });
  const o = r.headers.get('origin');
  return new Response(Buffer.from(m[2], 'base64'), {
    headers: {
      'content-type': m[1] + (/^text|script|json/.test(m[1]) ? '; charset=utf-8' : ''),
      'cache-control': 'no-store',
      'access-control-allow-origin': o || '*',
      ...(o ? { 'access-control-allow-credentials': 'true' } : {}),
      'cross-origin-resource-policy': 'cross-origin',
    },
  });
}
/// Lo que una página usa de forma seguida: una llamada, un teclado de música, una impresora…
const APARATOS = ['media', 'midi', 'midiSysex', 'hid', 'serial', 'usb'];
const listas = new WeakSet();
/// Cuenta lo quitado en esa pestaña.
function apunta(y, d, pagina, yendo) {
  const corta = ['script', 'xhr', 'stylesheet', 'subFrame'].includes(d.resourceType) ? 1 : 0;
  y.p.quitados++;
  y.p.cortados = (y.p.cortados || 0) + corta;
  // Lo de una página que aún no ha llegado se le guarda para cuando llegue.
  if (yendo && D.origen(pagina) === D.origen(yendo.url)) {
    yendo.quitados++;
    yendo.cortados += corta;
  }
  clearTimeout(y.p.relojQ);
  y.p.relojQ = setTimeout(() => (deWC.get(d.webContents)?.v || y.v).pinta(), 200);
}
function prepara(ses, esPrivada, tor) {
  if (listas.has(ses)) return;
  listas.add(ses);
  (tor ? (P.aplicaTor(ses), P.espera(ses)) : P.aplica(ses)).catch(e => console.error('Proxy:', e.message));
  // A las webs, como cualquier Chromium: WhatsApp echa a quien lleva un nombre que no conoce, y Zara o El Corte Inglés, a Electron.
  // Las pocas que rechazan a quien lo calla, como el acceso de Google, están en honest-sites.js, y las que se descubren, en learned-sites.js: a esas se les dice, en la cabecera (más abajo) y en preload.js.
  ses.setUserAgent(CHROME, idiomas());
  if (!MAC) {
    const l = ses.availableSpellCheckerLanguages;
    const pon = () => ses.setSpellCheckerLanguages(correctores(l, t.idioma, t.locale));
    pon();
    // Los diccionarios se bajan la primera vez. Con la VPN aún conectando fallan, y el motor no lo repite.
    if (!tor && R.activa()) {
      let falta = false;
      ses.once('spellcheck-dictionary-download-failure', () => (falta = true));
      R.listo().then(
        () => {
          if (!falta) return;
          ses.setSpellCheckerLanguages([]);
          pon();
        },
        () => {},
      );
    }
  }
  ses.webRequest.onBeforeRequest((d, sigue) => {
    const cifrada = tor && T.cifrada(d.url);
    if (cifrada) {
      if (d.resourceType === 'mainFrame') T.cambiadas.add(cifrada);
      return sigue({ redirectURL: cifrada });
    }
    if (d.resourceType === 'mainFrame' || d.resourceType === 'subFrame') {
      const s = H.corta(d.url),
        y = s && d.webContents && deWC.get(d.webContents);
      // El aviso sale al fallar la carga: page-events.js. En un marco basta con no cargarlo.
      if (s && d.resourceType === 'mainFrame' && y?.p) y.p.porFraude = { u: d.url, s };
      if (s) return sigue({ cancel: true });
      if (d.resourceType === 'mainFrame' && !tor) {
        const { p } = (d.webContents && deWC.get(d.webContents)) || {};
        if (!p) return sigue({});
        return void C.decide(d, { ses, privada: esPrivada, p }).then(
          ({ a, para }) => {
            if (para) p.porSinCifrar = { u: d.url, formulario: d.method !== 'GET' };
            if (a) p.sube?.({ de: d.url, a });
            else if (d.url === p.supuesta) p.sube?.({ de: C.descifra(d.url), a: d.url });
            const y = p.yendo?.url || '',
              ancla = /#.*/s.exec(d.url)?.[0] || (C.sinAncla(y) === d.url ? y.slice(d.url.length) : '');
            sigue(para ? { cancel: true } : a ? { redirectURL: a + ancla } : {});
          },
          e => {
            console.error('Pasar a https:', e.message);
            sigue({});
          },
        );
      }
    }
    if (d.resourceType === 'mainFrame' || !/^(https?|wss?):/.test(d.url)) return sigue({});
    const y = d.webContents && deWC.get(d.webContents);
    let pagina = '';
    try {
      pagina = d.webContents?.getURL() || d.frame?.top?.url || '';
    } catch {}
    const yendo = y?.p?.yendo;
    pagina = paginaDe(pagina, yendo?.url, d.referrer);
    // Lo que pide una extensión para sí misma no es de ninguna web.
    if (pagina.startsWith('chrome-extension://')) return sigue({});
    const q = pagina && E.decide(d.url, pagina, d.resourceType);
    if (!q) {
      if (y?.p && AV.apunta(y.p, d, pagina || y.p.url)) (deWC.get(d.webContents)?.v || y.v).pinta();
      return sigue({});
    }
    const cortar = () => {
      if (y?.p) apunta(y, d, pagina, yendo);
      sigue(q === '-' ? { cancel: true } : { redirectURL: pieza(q) });
    };
    if (!S.quizaInocente(d.url, pagina, d.resourceType)) return cortar();
    S.inocente(d.url, ses).then(si => (si ? sigue({}) : cortar()), cortar);
  });
  /// Mientras dure esa página, su pestaña no se duerme.
  const capta = wc => {
    const p = deWC.get(wc)?.p;
    if (p) p.capta = true;
  };
  ses.webRequest.onBeforeSendHeaders((d, sigue) => {
    if (d.resourceType === 'mainFrame') {
      const yendo = d.webContents && deWC.get(d.webContents)?.p?.yendo;
      if (yendo) yendo.enviado = d.method !== 'GET';
    }
    d.requestHeaders['Sec-GPC'] = '1';
    nombra(d.url, d.requestHeaders, { privada: esPrivada, tor });
    conPistas(d.url, d.requestHeaders);
    sigue({ requestHeaders: d.requestHeaders });
  });
  if (!tor)
    ses.webRequest.onCompleted(d => {
      L.apunta(d);
      F.apunta(d);
    });
  ses.on('select-webauthn-account', (_, d, sigue) => cuentas(d, sigue));
  // En Windows la ventana de las passkeys es la del sistema.
  if (process.platform !== 'win32') {
    ses.on('webauthn-hybrid-request', (_, d) => movil(d));
    ses.on('webauthn-hybrid-request-completed', (_, d) => movilFin(d));
  }
  ses.setPermissionRequestHandler((wc, k, sigue, d) => {
    if (tor) return sigue(libre(k));
    const y = Y.deja(wc, k, d.requestingUrl || '');
    if (y !== null) return sigue(y);
    permiso(wc, k, d, esPrivada).then(
      si => {
        if (si && APARATOS.includes(k)) capta(wc);
        sigue(si);
      },
      () => sigue(false),
    );
  });
  Y.prepara(ses, { privada: esPrivada, tor });
  ses.setPermissionCheckHandler((wc, k, o, d) => {
    if (libre(k)) return true;
    if (tor) return false;
    const y = Y.deja(wc, k, o || d.requestingUrl || '');
    if (y !== null) return y;
    const g = D.datos().permisos,
      x = D.origen(o || d.requestingUrl || '');
    return !!x && clavePermiso(x, k, d).every(y => g[y]);
  });
  ses.setDisplayMediaRequestHandler(
    async (r, sigue) => {
      try {
        const wc = require('electron').webContents.fromFrame(r.frame),
          y = deWC.get(wc);
        if (!y?.p) return sigue({});
        // En Wayland elige el propio escritorio; en los demás, una lista con miniaturas.
        const l = await desktopCapturer.getSources({
          types: ['screen', 'window'],
          thumbnailSize: { width: 240, height: 150 },
        });
        if (!l.length) return sigue({});
        const i = WAYLAND
          ? 0
          : await y.v.pide(y.p, 'pantalla', {
              origen: D.huesped(r.securityOrigin),
              lista: l.map(s => ({ nombre: s.name, foto: s.thumbnail.toDataURL() })),
            });
        if (i === null || !l[i]) return sigue({});
        capta(wc);
        sigue({ video: l[i], ...(r.audioRequested && process.platform === 'win32' ? { audio: 'loopback' } : {}) });
      } catch {
        try {
          sigue({});
        } catch {}
      }
    },
    { useSystemPicker: true },
  );
  ses.on('will-download', G.alBajar);
  ses.protocol.handle('ruster', interna);
  ses.protocol.handle('ruster-pieza', daPieza);
}
module.exports = { prepara, pieza, daPieza };
