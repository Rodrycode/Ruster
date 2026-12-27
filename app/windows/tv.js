'use strict';
// Enviar el vídeo de la página a una tele con Google Cast. La red de casa se mira solo al pedirlo. Es la tele la que se baja el vídeo:
// con Tor no se puede, y con VPN o proxy se avisa antes. Cómo se habla con ella, en network/cast.js.
const AV = require('../downloads/media-finder'),
  C = require('../network/cast'),
  D = require('../storage/data'),
  F = require('./floating-video'),
  P = require('../network/proxy'),
  R = require('../network/vpn'),
  { t } = require('../i18n');
/// Lo que hay en marcha en cada ventana.
const deVentana = new WeakMap();
const posible = p => !!p && !!D.origen(p.url) && (AV.lleva(p) || !!F.estado(p));
const enTele = v => deVentana.get(v)?.tele || null;

/// Lo que se puede mandar: con su propia dirección, que la tele pueda abrir. Ni troceado por la página, ni de este equipo.
const enviable = u => {
  if (!C.tipoDe(u)) return false;
  const h = new URL(u).hostname;
  return C.mandos.deAqui || !/^(localhost|127\..*|0\.0\.0\.0|\[::1?\]|.*\.localhost)$/i.test(h);
};
async function videos(p, url) {
  if (url) return enviable(url) ? [{ url, nombre: p.titulo }] : [];
  const l = await AV.deLaPagina(p).catch(() => []);
  return l.filter(x => x.grupo !== 'enlace' && enviable(x.url)).slice(0, 20);
}
const MIRA = (u, pausa) =>
  `(()=>{for(const v of document.querySelectorAll('video,audio'))if([v.currentSrc,v.src,...[...v.querySelectorAll('source')].map(s=>s.src)].some(x=>String(x).split('#')[0]===${JSON.stringify(u)})){${pausa ? 'v.pause();' : ''}return +v.currentTime||0}return null})()`;
/// Por dónde va en la página, para seguir ahí en la tele. Con `pausa`, además se para: si no, sonaría dos veces.
async function enPagina(p, url, pausa) {
  const wc = p.vista?.webContents;
  if (!wc || wc.isDestroyed()) return 0;
  const l = await Promise.all(
    wc.mainFrame.framesInSubtree
      .slice(0, 40)
      .map(f =>
        Promise.race([
          f.executeJavaScript(MIRA(url, pausa)).catch(() => null),
          new Promise(s => setTimeout(s, 1000, null)),
        ]),
      ),
  );
  return Math.max(0, ...l.filter(Number.isFinite));
}

function pinta(v, x) {
  if (v.w.isDestroyed() || deVentana.get(v) !== x || v.abierto?.tipo !== 'tele') return;
  const { fase, videos: l = [], teles = [], elegido = 0, buscando = false, texto = '', tele } = x;
  v.abierto.datos = {
    fase,
    texto,
    buscando,
    elegido,
    videos: l.map(y => String(y.nombre || y.url).slice(0, 120)),
    teles: teles.map(({ nombre, modelo }) => ({ nombre, modelo })),
    ...(tele && { en: tele.aparato.nombre, titulo: x.titulo, ...tele.estado }),
  };
  v.muestra();
}
/// Se pulsa en el menú. `url`: la del vídeo que había debajo del puntero.
function abre(v, url) {
  const p = v.actual,
    ya = deVentana.get(v);
  if (v.tor) return v.avisa(t('tele.conTor'));
  if (!p) return;
  if (ya?.tele) {
    v.abre('tele', {});
    return pinta(v, ya);
  }
  ya?.corta?.();
  const x = { p, url, fase: R.activa() || P.fijoUsuario() ? 'aviso' : 'busca' };
  deVentana.set(v, x);
  v.abre('tele', {});
  if (x.fase === 'aviso') return pinta(v, x);
  return busca(v, x);
}
async function busca(v, x) {
  x.corta?.();
  Object.assign(x, { fase: 'busca', buscando: true, teles: [], texto: '' });
  pinta(v, x);
  x.videos = await videos(x.p, x.url);
  const vale = () => deVentana.get(v) === x && v.abierto?.tipo === 'tele' && !v.w.isDestroyed();
  if (!vale()) return;
  if (!x.videos.length) {
    x.buscando = false;
    x.fase = 'nada';
    return pinta(v, x);
  }
  const b = C.busca(tele => {
    if (!vale()) return b.corta();
    x.teles.push(tele);
    pinta(v, x);
  });
  x.corta = b.corta;
  // Si se cierra el panel, se deja de preguntar.
  const mira = setInterval(() => vale() || b.corta(), 100);
  await b.fin;
  clearInterval(mira);
  if (x.corta !== b.corta) return; // Ya se está buscando otra vez.
  x.buscando = false;
  pinta(v, x);
}
async function manda(v, x, i) {
  const a = x.teles?.[i],
    y = x.videos?.[x.elegido || 0];
  if (!a || !y || x.fase !== 'busca') return;
  // Puede haberse encendido mientras se elegía.
  if ((R.activa() || P.fijoUsuario()) && !x.avisado) {
    x.fase = 'aviso';
    return pinta(v, x);
  }
  x.corta?.();
  Object.assign(x, { fase: 'conecta', texto: a.nombre });
  pinta(v, x);
  const tele = new C.Tele(a);
  let puesto = false;
  tele.on('estado', () => pinta(v, x));
  tele.once('fin', e => {
    if (!puesto || deVentana.get(v) !== x) return;
    deVentana.delete(v);
    v.cierraPanel(['tele']);
    v.avisa(e ? e.message : t('tele.terminado', { tele: a.nombre }));
  });
  x.cancela = () => tele.para();
  try {
    await tele.conecta();
    const segundo = await enPagina(x.p, y.url, false);
    await tele.pon({ url: y.url, tipo: C.tipoDe(y.url), titulo: y.nombre, t: segundo });
    if (deVentana.get(v) !== x || v.w.isDestroyed()) return void tele.para();
    puesto = true;
    Object.assign(x, { fase: 'va', tele, titulo: String(y.nombre || '').slice(0, 120) });
    enPagina(x.p, y.url, true);
    pinta(v, x);
  } catch (e) {
    tele.para();
    if (deVentana.get(v) !== x) return;
    Object.assign(x, { fase: 'mal', texto: e.message });
    if (v.abierto?.tipo === 'tele') pinta(v, x);
    else v.avisa(e.message);
  }
}
/// Lo que se pulsa en el panel. De él solo llegan números de fila: las direcciones son las que encontró Ruster.
function hace(v, { que, n } = {}) {
  const x = deVentana.get(v);
  if (!x) return;
  const falla = e => v.avisa(e.message),
    { tele } = x;
  if (que === 'sigue' && x.fase === 'aviso') {
    x.avisado = true;
    return busca(v, x);
  }
  if (que === 'busca' && !tele && x.fase !== 'aviso') return busca(v, x);
  if (que === 'video' && x.videos?.[n]) x.elegido = n;
  if (que === 'manda') return manda(v, x, n);
  if (que === 'pausa') return tele?.pausa(!tele.estado.pausa).catch(falla);
  if (que === 'va' && Number.isFinite(n)) return tele?.va(n).catch(falla);
  if (que === 'para' && (tele || x.cancela)) {
    deVentana.delete(v);
    v.cierraPanel(['tele']);
    (tele ? tele.para() : x.cancela()).catch(() => {});
  }
}
/// Al cerrar la ventana la tele sigue: solo se deja de hablar con ella.
function suelta(v) {
  const x = deVentana.get(v);
  deVentana.delete(v);
  x?.corta?.();
  x?.tele?.cierra();
}
module.exports = { posible, enTele, abre, hace, suelta };
