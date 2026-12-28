'use strict';
// El modo lectura: mirar si una página es un artículo, sacarlo, enseñarlo limpio en su misma pestaña y volver. Solo está en la memoria.
const { ipcMain } = require('electron'),
  fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  S = require('../windows/shared'),
  { LECTURA, deLectura, original } = require('./address'),
  { limpia } = require('./article'),
  { t } = require('../i18n');
const TARDA = 12000,
  /// Los artículos que recuerda cada pestaña, para ir atrás y adelante.
  TOPE = 5;
const lee = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
/// Las piezas se leen la primera vez que hacen falta. Dentro de una función: no dejan nada puesto.
let deMira, deSaca;
const guionMira = () =>
    (deMira ||= `(() => { ${lee('readability/Readability-readerable.js')}
      return isProbablyReaderable(document) })()`),
  guionSaca = () =>
    (deSaca ||= `(() => { ${lee('readability/Readability.js')}
      return ${lee('extract.js')
        .replace(/^\/\/.*$/gm, '')
        .trim()} })()`);
const vivo = p => {
  const wc = p?.vista?.webContents;
  return wc && !wc.isDestroyed() ? wc : null;
};
/// Corre algo en la página sin que ella lo vea, a través del preload. Si tarda o falla, nada.
const esperan = new Map();
let numero = 0;
const dentro = (wc, code, ms = TARDA) =>
  new Promise(s => {
    const id = ++numero,
      fin = r => {
        clearTimeout(reloj);
        esperan.delete(id);
        s(r ?? null);
      },
      reloj = setTimeout(fin, ms, null);
    esperan.set(id, { wc, fin });
    try {
      wc.send('dentro', id, code);
    } catch {
      fin(null);
    }
  });
ipcMain.on('dentro', (e, id, r) => {
  const x = esperan.get(id);
  if (x?.wc === e.sender && e.senderFrame === e.sender.mainFrame) x.fin(r);
});

const enLectura = p => !!vivo(p) && vivo(p).getURL().startsWith(LECTURA);
/// ¿Hay artículo? Se mira cuando la página ya se ve, sin retrasarla. Una portada tiene mucho texto, pero no es un artículo.
function mira(v, p) {
  clearTimeout(p.relojArticulo);
  p.relojArticulo = setTimeout(async () => {
    const wc = vivo(p),
      u = wc?.getURL() || '';
    let si = false;
    if (D.origen(u) && new URL(u).pathname !== '/') si = (await dentro(wc, guionMira(), 3000)) === true;
    if (!vivo(p) || wc.getURL() !== u || !!p.articulo === si) return;
    p.articulo = si;
    (S.deWC.get(wc)?.v || v).pinta();
  }, 250);
}
/// El artículo de lo que se ve, limpio, o nada.
async function saca(p) {
  const wc = vivo(p),
    u = wc?.getURL() || '';
  if (enLectura(p)) return p.lecturas?.get(original(u)) || null;
  if (!D.origen(u)) return null;
  const x = await dentro(wc, guionSaca());
  // Si mientras tanto se ha ido a otra, no es de esta.
  return vivo(p) && wc.getURL() === u ? limpia(x, u) : null;
}
function recuerda(p, a) {
  const m = (p.lecturas ||= new Map());
  m.delete(a.url);
  m.set(a.url, a);
  if (m.size > TOPE) m.delete(m.keys().next().value);
}
async function entra(v, p) {
  if (p.entrando || enLectura(p)) return false;
  p.entrando = true;
  try {
    const a = await saca(p);
    if (!a) {
      if (vivo(p)) v.avisa(t('lectura.sinArticulo'));
      return false;
    }
    recuerda(p, { ...a, pestana: p.titulo });
    await vivo(p)
      .loadURL(deLectura(a.url))
      .catch(() => {});
    if (enLectura(p) && v.actual === p) vivo(p).focus();
    return enLectura(p);
  } finally {
    p.entrando = false;
  }
}
/// Vuelve a la página por donde se vino, y así sigue por donde iba. Si no se vino de ella, se carga.
function sale(v, p) {
  const h = vivo(p)?.navigationHistory;
  if (!h || !enLectura(p)) return;
  const u = original(vivo(p).getURL()),
    i = h.getActiveIndex();
  if (v.actual === p) vivo(p).focus();
  if (h.getEntryAtIndex(i - 1)?.url === u) h.goBack();
  else if (u) v.carga(p, u);
}
const cambia = (v, p = v.actual) => (enLectura(p) ? sale(v, p) : p && entra(v, p));
/// Uno guardado, en una pestaña: en la de inicio, si es la que se ve, o en otra.
function abre(v, a) {
  const u = deLectura(a.url),
    p = v.actual?.url === S.INICIO ? v.actual : v.nueva(u);
  recuerda(p, { ...a, pestana: a.titulo });
  if (p.url === S.INICIO) v.carga(p, u);
  return p;
}

const VISTA = {
    letra: ['sans', 'serif'],
    ancho: ['estrecho', 'normal', 'ancho'],
    tema: ['auto', 'claro', 'sepia', 'oscuro'],
  },
  TAMANOS = [14, 32];
function vista(v) {
  const g = (v.privada && v.vistaLectura) || D.datos().lectura || {},
    r = {};
  for (const [k, l] of Object.entries(VISTA))
    r[k] = l.includes(g[k]) ? g[k] : { letra: 'serif', ancho: 'normal', tema: 'auto' }[k];
  r.tamano = Number.isInteger(g.tamano) ? Math.min(TAMANOS[1], Math.max(TAMANOS[0], g.tamano)) : 19;
  return r;
}
/// Lo único que puede pedir la página de lectura. Va por su propio canal: a los ajustes y a lo demás no llega (pages/handlers.js).
const ORDENES = {
  articulo: (_, { v, p, u }) => {
    const a = p.lecturas?.get(u);
    // Se ha recargado la sesión, o se ha escrito a mano: la página de verdad.
    if (!a) return void (u && v.carga(p, u));
    return { ...a, vista: vista(v) };
  },
  vista: (x, { v }) => {
    const n = { ...vista(v), ...(x && typeof x === 'object' ? x : {}) };
    // De incógnito no se apunta: vale para esa ventana.
    if (v.privada) v.vistaLectura = n;
    else {
      D.datos().lectura = n;
      D.datos().lectura = vista(v);
      D.guardar();
    }
    return vista(v);
  },
  sale: (_, { v, p }) => sale(v, p),
  /// Ya está montada: si se había pedido oírla, se empieza.
  lista: (_, { v, p }) => {
    if (!p.leeAlAbrir) return;
    p.leeAlAbrir = false;
    v.leeEnVoz(p);
  },
};
ipcMain.handle('lectura', (e, o, x) => {
  const y = S.deWC.get(e.sender),
    f = e.senderFrame;
  if (!y?.p || !f || f !== e.sender.mainFrame || !f.url.startsWith(LECTURA)) return;
  if (Object.hasOwn(ORDENES, o)) return ORDENES[o](x, { ...y, u: original(f.url) });
});
module.exports = { ORDENES, abre, cambia, dentro, enLectura, entra, mira, saca, sale, vista, vivo };
