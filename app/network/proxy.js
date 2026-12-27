'use strict';
// Por dónde sale Ruster a la red: como diga el sistema, directo, por un proxy puesto a mano o por un archivo de configuración automática (PAC).
// Con un proxy puesto no hay plan B: si no responde, la web no carga. Nunca se sale por la línea del usuario sin que lo sepa.
const { app, session, webContents } = require('electron'),
  D = require('../storage/data'),
  T = require('./tor'),
  V = require('./vpn');
const TIPOS = { http: 'HTTP', https: 'HTTPS', socks5: 'SOCKS5', socks4: 'SOCKS4' };
const sesiones = new Set(),
  hechas = new WeakMap(),
  deTor = new WeakSet();
const alCambiar = new Set(); // Lo que no va por el motor (torrents y vídeos) se corta o se para aquí.
let suyo = ''; // El del usuario, como lo entienden otros programas.

function delSistema() {
  const p = D.datos().proxy || {};
  if (p.modo === 'no') return { mode: 'direct' };
  if (p.modo === 'manual')
    return {
      mode: 'fixed_servers',
      proxyRules: `${p.tipo}://${p.host}:${p.puerto}`,
      proxyBypassRules: ['<local>', ...(p.excepto || [])].join(';'),
    };
  if (p.modo === 'auto') return { mode: 'pac_script', pacScript: p.pac };
  return { mode: 'system' };
}
/// Con un país elegido manda la VPN, que sale a su vez por el proxy que haya.
const config = () => (V.activa() ? V.regla() : delSistema());
const fijoUsuario = () => ['manual', 'auto'].includes(D.datos().proxy?.modo),
  fijo = () => V.activa() || fijoUsuario();
/// Con proxy, las videollamadas no pueden enseñar la dirección de verdad.
const webrtc = wc =>
  wc.setWebRTCIPHandlingPolicy(
    fijo() || deTor.has(wc.session) ? 'disable_non_proxied_udp' : 'default_public_interface_only',
  );
/// Al cambiar, primero se espera a que el PAC esté leído: cerrar las conexiones antes cortaría su descarga.
/// Cada sesión se prepara una vez; quien vaya a cargar algo espera a que esté.
function aplica(ses, otra) {
  if (deTor.has(ses)) return hechas.get(ses);
  if (!otra && hechas.has(ses)) return hechas.get(ses);
  sesiones.add(ses);
  sinNombres(ses, V.activa());
  const p = ses.setProxy(config()).then(async () => {
    if (otra) {
      await ses.resolveProxy('https://www.google.com/');
      await ses.closeAllConnections();
    }
    if (ses === session.defaultSession) await mira();
  });
  hechas.set(ses, p);
  return p;
}
/// Las sesiones de Tor van aparte y no les afecta el proxy de Ajustes.
function aplicaTor(ses) {
  deTor.add(ses);
  sinNombres(ses, true);
  hechas.set(ses, T.aplica(ses));
}
const espera = (ses = session.defaultSession) => hechas.get(ses) || Promise.resolve();
/// Las webs pueden pedir que se consulten nombres por adelantado, y eso sale por la conexión normal: se les dice que no.
const conAviso = new WeakSet();
function sinNombres(ses, si) {
  if (si === conAviso.has(ses)) return;
  conAviso[si ? 'add' : 'delete'](ses);
  ses.webRequest.onHeadersReceived(
    si
      ? (d, sigue) => {
          const h = d.responseHeaders || {};
          for (const k in h) if (/^x-dns-prefetch-control$/i.test(k)) delete h[k];
          h['X-DNS-Prefetch-Control'] = ['off'];
          sigue({ responseHeaders: h });
        }
      : null,
  );
}
/// La red sin la VPN, para lo que hace falta antes de que la haya: bajar Tor y saber qué proxy tiene el usuario.
async function directa() {
  if (!V.activa()) return session.defaultSession;
  const s = session.fromPartition('sin-vpn');
  s.setSpellCheckerLanguages([]); // Si no, el motor baja por ella los diccionarios del corrector. Apagarlo no lo evita.
  await s.setProxy(delSistema());
  return s;
}
/// Lo que pide el motor por su cuenta, que no va en ninguna sesión (engine-proxy.js).
const delMotor = () => app.setProxy(config()).catch(() => {});
/// Ha cambiado la VPN: todo lo abierto pasa a salir por donde toca ahora, y lo que estuviera a medias se corta.
async function reparte() {
  for (const f of alCambiar) f();
  await Promise.all([delMotor(), ...[...sesiones].map(s => aplica(s, true).catch(() => {}))]);
  for (const w of webContents.getAllWebContents()) if (!w.isDestroyed()) webrtc(w);
  for (const f of alCambiar) f(); // Otra vez: el proxy del usuario se acaba de leer ahora.
}
/// Las descargas de vídeo las hace otro programa: se le pasa el mismo proxy.
async function mira() {
  const ses = await directa(),
    m = /^(PROXY|HTTPS|SOCKS5?|SOCKS4)\s+(\S+)/.exec((await ses.resolveProxy('https://www.youtube.com/')).trim());
  suyo = m
    ? { PROXY: 'http', HTTPS: 'https', SOCKS5: 'socks5h', SOCKS: 'socks4a', SOCKS4: 'socks4a' }[m[1]] + '://' + m[2]
    : '';
}

/// Lo escrito en Ajustes. Devuelve qué está mal, o nada.
function pon(x) {
  const modo = ['no', 'manual', 'auto'].includes(x.modo) ? x.modo : 'sistema',
    p = { ...(D.datos().proxy || {}), modo };
  if (modo === 'manual') {
    let host = String(x.host || '').trim(),
      puerto = String(x.puerto || '').trim(),
      tipo = TIPOS[x.tipo] ? x.tipo : 'http';
    // Se admite pegar «socks5://servidor:1080» entero.
    const m = /^(?:(https?|socks[45]):\/\/)?(\[[0-9a-f:]+\]|[^\s:/@]+)(?::(\d+))?\/?$/i.exec(host);
    if (!m) return 'Escribe el servidor, por ejemplo proxy.miempresa.com';
    if (m[1]) tipo = m[1].toLowerCase();
    host = m[2];
    puerto = m[3] || puerto;
    if (!/^\d{1,5}$/.test(puerto) || +puerto < 1 || +puerto > 65535)
      return 'Falta el puerto: un número entre 1 y 65535';
    Object.assign(p, {
      tipo,
      host,
      puerto: +puerto,
      excepto: String(x.excepto || '')
        .split(/[\s,;]+/)
        .filter(e => /^[\w.*:[\]/-]+$/.test(e)),
    });
  }
  if (modo === 'auto') {
    try {
      const u = new URL(String(x.pac || '').trim());
      if (!/^https?:$/.test(u.protocol)) throw 0;
      p.pac = u.href;
    } catch {
      return 'Escribe la dirección del archivo, que empieza por http:// o https://';
    }
  }
  D.datos().proxy = p;
  D.guardar();
  return '';
}
/// Lo aplica a todo lo abierto y prueba si hay conexión.
async function cambia(x) {
  const mal = pon(x);
  if (mal) return { mal };
  if (V.activa()) await V.reinicia();
  else await reparte();
  try {
    await V.listo();
    await session.defaultSession.fetch('https://www.google.com/generate_204', {
      cache: 'no-store',
      credentials: 'omit',
      signal: AbortSignal.timeout(12000),
    });
    return { bien: 'Guardado. Hay conexión' };
  } catch {
    return { mal: fijo() ? 'Guardado, pero por ese proxy no hay conexión' : 'Guardado, pero no hay conexión' };
  }
}
module.exports = {
  TIPOS,
  aplicaTor,
  aplica,
  alCambiar: f => alCambiar.add(f),
  espera,
  cambia,
  reparte,
  directa,
  webrtc,
  fijo,
  fijoUsuario,
  delUsuario: () => suyo,
  descargas: () => V.direccion() || suyo,
};
