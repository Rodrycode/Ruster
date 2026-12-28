'use strict';
// Las webs se abren cifradas siempre que se pueda. Aquí, qué direcciones se cambian, cuáles no pueden y cuáles acepta el usuario sin cifrar.
// Quién lo aplica: session.js al pedir la página y page-events.js si falla. Con Tor lo lleva tor.js, que no deja pasar nada sin preguntar.
const D = require('../storage/data');
/// Los fallos de una web que no atiende por https: rechaza, corta, no habla TLS o tarda. Con un certificado que no vale (de -200 para
/// abajo) no: podría ser alguien en medio, y sale el aviso de siempre.
const NO_ATIENDE = [-7, -100, -101, -102, -104, -107, -109, -111, -113, -118, -120, -310, -324],
  CADUCA = 7 * 864e5; // Pasado ese tiempo se vuelve a probar: quizá ya pueda.
const mandos = { espera: 6000, esperaVpn: 20000, resuelve };
const host = u => {
  try {
    return new URL(u).host;
  } catch {
    return '';
  }
};
const cifra = u => u.replace(/^http:/i, 'https:').replace(/^ws:/i, 'wss:'),
  descifra = u => u.replace(/^https:/i, 'http:'),
  sinAncla = u => String(u).split('#')[0];
const IP = /^(\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:.]+\])$/i;
/// La red de casa y este equipo: «localhost», el router, una impresora.
function deCasa(h) {
  h = h.toLowerCase().replace(/\.$/, '');
  if (h.startsWith('[')) return /^\[(::1?|f[cd][0-9a-f]{2}:.*|fe[89ab][0-9a-f]:.*)\]$/.test(h);
  if (IP.test(h)) {
    const [a, b] = h.split('.').map(Number);
    return (
      [0, 10, 127].includes(a) ||
      (a === 172 && b > 15 && b < 32) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254) ||
      (a === 100 && b > 63 && b < 128)
    );
  }
  return !h.includes('.') || /\.(localhost|local|lan|home|internal|home\.arpa)$/.test(h);
}
const esDeCasa = u => {
  try {
    return deCasa(new URL(u).hostname);
  } catch {
    return false;
  }
};
/// La dirección cifrada, o nada si no se cambia. Con otro puerto no hay forma de saber cuál es el cifrado, y los números de internet
/// casi nunca tienen certificado.
function cifrable(u) {
  if (!/^http:/i.test(u)) return '';
  const x = new URL(u);
  return x.port || IP.test(x.hostname) || deCasa(x.hostname) ? '' : cifra(u);
}

/// Lo de esta vez, por sesión: así lo de incógnito se va al cerrar y no se mezcla.
const deSesion = new WeakMap();
const memoria = ses => {
  if (!deSesion.has(ses)) deSesion.set(ses, { noPueden: new Set(), aceptadas: new Set(), casa: new Set() });
  return deSesion.get(ses);
};
const olvidaSesion = ses => deSesion.delete(ses);
const guardadas = () => (D.datos().sinHttps ||= {});
function noPuede(ses, privada, u) {
  const h = host(u);
  if (memoria(ses).noPueden.has(h)) return true;
  if (privada || !guardadas()[h]) return false;
  if (Date.now() - guardadas()[h] < CADUCA) return true;
  delete guardadas()[h];
  return false;
}
/// `dura`: se recuerda también la próxima vez. Si solo ha tardado, no.
function apunta(ses, privada, u, dura) {
  const h = host(u);
  memoria(ses).noPueden.add(h);
  if (privada || !dura || D.reservada(u)) return;
  const g = guardadas();
  g[h] = Date.now();
  for (const k of Object.keys(g).slice(0, -300)) delete g[k];
  D.guardar();
}
/// Ha entrado cifrada: si se había apuntado que no podía, ya no vale.
function puede(ses, privada, u) {
  if (!u.startsWith('https:')) return;
  const h = host(u);
  memoria(ses).noPueden.delete(h);
  if (!privada && guardadas()[h]) {
    delete guardadas()[h];
    D.guardar();
  }
}
/// Muchos routers se abren por un nombre, como «tplinkwifi.net», que solo existe en casa. Con VPN o proxy no se pregunta: el nombre
/// se consultaría por la conexión normal.
async function resuelve(ses, h, u) {
  if (require('./vpn').activa() || require('./proxy').fijoUsuario()) return [];
  if ((await ses.resolveProxy(u)) !== 'DIRECT') return [];
  return (await ses.resolveHost(h)).endpoints.map(x => (x.family === 'ipv6' ? `[${x.address}]` : x.address));
}
async function enCasa(ses, u) {
  const { hostname } = new URL(u),
    { casa } = memoria(ses);
  if (casa.has(hostname)) return true;
  const l = await Promise.race([
    mandos.resuelve(ses, hostname, u).catch(() => []),
    new Promise(s => setTimeout(s, 1500, [])),
  ]);
  if (!l.length || !l.every(deCasa)) return false;
  casa.add(hostname);
  return true;
}

/// Por dónde ha pasado cada petición. Una web que devuelve de https a http daría vueltas sin fin.
const vueltas = new Map();
function pasos(id) {
  if (!vueltas.has(id)) vueltas.set(id, new Set());
  if (vueltas.size > 200) vueltas.delete(vueltas.keys().next().value);
  return vueltas.get(id);
}
/// Lo mismo si es la página, y no el servidor, la que lleva otra vez a http.
function insiste(p, a) {
  const s = p.insistencia,
    t = Date.now();
  p.insistencia = s?.a === a && t - s.t < 10e3 ? { ...s, n: s.n + 1 } : { a, t, n: 1 };
  return p.insistencia.n > 4;
}
/// Qué se hace con una página que se va a abrir: `{ a }`, pedirla ahí; `{ para }`, preguntar antes; vacío, dejarla.
async function decide({ url, id, method }, { ses, privada, p }) {
  const u = sinAncla(url),
    antes = pasos(id);
  if (/^https:/i.test(u)) antes.add(u);
  if (!/^http:/i.test(u) || esDeCasa(u) || aceptada(ses, u)) return {};
  const avisa = D.datos().avisaSinCifrar,
    a = method === 'GET' && !noPuede(ses, privada, u) && cifrable(u);
  if (a) {
    if (!avisa && (await enCasa(ses, a))) return {};
    if (!antes.has(a) && !insiste(p, a)) return { a };
    apunta(ses, privada, u, antes.has(a));
  }
  return avisa ? { para: true } : {};
}
const acepta = (ses, u) => memoria(ses).aceptadas.add(host(descifra(u))),
  aceptada = (ses, u) => memoria(ses).aceptadas.has(host(u));
/// Al borrar el historial.
const olvida = () => {
  D.datos().sinHttps = {};
  deSesion.delete(require('electron').session.defaultSession);
};
module.exports = {
  NO_ATIENDE,
  mandos,
  cifra,
  descifra,
  sinAncla,
  deCasa,
  esDeCasa,
  cifrable,
  decide,
  noPuede,
  apunta,
  puede,
  acepta,
  aceptada,
  olvida,
  olvidaSesion,
};
