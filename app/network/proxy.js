'use strict';
// Por dónde sale Ruster a la red: como diga el sistema, directo, por un proxy puesto a mano o por un archivo de configuración automática (PAC).
// Con un proxy puesto no hay plan B: si no responde, la web no carga. Nunca se sale por la línea del usuario sin que lo sepa.
const { app, session, webContents } = require('electron'),
  D = require('../storage/data'),
  T = require('./tor');
const TIPOS = { http: 'HTTP', https: 'HTTPS', socks5: 'SOCKS5', socks4: 'SOCKS4' };
const sesiones = new Set(),
  hechas = new WeakMap(),
  deTor = new WeakSet();
let paraDescargas = '';

function config() {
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
const fijo = () => ['manual', 'auto'].includes(D.datos().proxy?.modo);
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
  const p = ses.setProxy(config()).then(async () => {
    if (otra) {
      await ses.resolveProxy('https://www.google.com/');
      await ses.closeAllConnections();
    }
    if (ses === session.defaultSession) await mira(ses);
  });
  hechas.set(ses, p);
  return p;
}
/// Las sesiones de Tor van aparte y no les afecta el proxy de Ajustes.
function aplicaTor(ses) {
  deTor.add(ses);
  hechas.set(ses, T.aplica(ses));
}
const espera = ses => hechas.get(ses) || Promise.resolve();
/// Las descargas de vídeo las hace otro programa: se le pasa el mismo proxy.
async function mira(ses) {
  const m = /^(PROXY|HTTPS|SOCKS5?|SOCKS4)\s+(\S+)/.exec((await ses.resolveProxy('https://www.youtube.com/')).trim());
  paraDescargas = m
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
  await app.setProxy(config()).catch(() => {});
  await Promise.all([...sesiones].map(s => aplica(s, true).catch(() => {})));
  for (const w of webContents.getAllWebContents()) if (!w.isDestroyed()) webrtc(w);
  try {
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
module.exports = { TIPOS, aplicaTor, aplica, espera, cambia, webrtc, fijo, descargas: () => paraDescargas };
