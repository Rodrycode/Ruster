'use strict';
// Traducir páginas en el equipo. La página, en su mundo aparte (inject/translate.js), va pidiendo textos y los pone ella;
// aquí se decide en qué idioma está, se bajan las piezas y se le pasa el texto al motor. Nada de eso se guarda ni sale del equipo.
const { ipcMain } = require('electron'),
  path = require('path');
const D = require('../storage/data'),
  P = require('./pieces'),
  S = require('../windows/shared'),
  { idioma } = require('./detect'),
  { t } = require('../i18n'),
  { dominio } = require('../storage/domain');
const mandos = { motor: path.join(__dirname, 'translate-engine.js') }; // Las pruebas ponen otro.
const motor = require('./engine')({
  archivo: () => mandos.motor,
  nombre: t('idiomas.servicio'),
});
/// El motor de Windows 7 no sabe descomprimir los modelos.
const posible = !!require('zlib').zstdDecompress;
/// Lo más que se le admite a una página de una vez.
const TEXTOS = 60,
  LETRAS = 20000;

let nombres; // Los de cada idioma, en el de Ruster.
const nombre = l =>
  ({ 'zh-Hans': t('idiomas.chino'), 'zh-Hant': t('idiomas.chinoTradicional'), nb: t('idiomas.noruego') })[l] ||
  (nombres ||= new Intl.DisplayNames(t.locale, { type: 'language' })).of(l);
/// Cómo se llama en Ajustes cada cosa bajada.
const pieza = k => {
  if (k === 'oido') return t('idiomas.subtitulos');
  if (k.startsWith('voz-')) return t('idiomas.subtitulosEn', { idioma: nombre(k.slice(4)) });
  const [, de, a] = /^(.+)-(\w+)$/.exec(k) || [];
  return de ? t('idiomas.traducirDe', { de: nombre(de), a: nombre(a) }) : t('idiomas.traductor');
};
/// Al que se traduce: el de Ruster.
const destino = () => t.idioma;
/// Por qué modelos se pasa, o nada si no se puede. Todo va por el inglés.
function pasos(de, a = destino()) {
  if (!posible || !de || de === a) return null;
  const l = [de !== 'en' && `${de}-en`, a !== 'en' && `en-${a}`].filter(Boolean);
  return l.every(P.hay) ? l : null;
}
const falta = (de, privada) => P.faltan(['traductor', ...pasos(de)], privada),
  pesa = l => l.reduce((n, k) => n + P.tamano(k), 0);
/// De qué idiomas se puede traducir, por su nombre.
const idiomas = () =>
  Object.keys(P.mandos.piezas)
    .map(k => /^(.+)-en$/.exec(k)?.[1])
    .concat('en')
    .filter(l => l && l !== 'voz' && pasos(l))
    .map(l => ({ l, nombre: nombre(l) }))
    .sort((a, b) => t.compara(a.nombre, b.nombre));

/// Lo que se ha elegido para un idioma o para una web: «siempre», «nunca» o nada.
const elegido = (que, k) => {
  const x = D.datos().traducir[que];
  return Object.hasOwn(x, k) ? x[k] : '';
};
const web = p => dominio(D.huesped(p.url));
const elige = (v, t, k, que) => {
  if (!v.privada && k && !D.reservada(v.actual?.url || '')) elegida(t, k, que);
};
function elegida(t, k, que) {
  const d = D.datos(),
    l = { ...d.traducir[t] };
  delete l[k];
  if (que === 'siempre' || que === 'nunca') l[k] = que;
  d.traducir = { ...d.traducir, [t]: l };
  D.guardar();
}

const cual = wc => {
  const y = S.deWC.get(wc);
  return y?.p ? y : null;
};
/// El marco de arriba y los que son de la misma web.
const marcos = p => {
  const wc = p.vista?.webContents;
  if (!wc || wc.isDestroyed()) return [];
  const m = wc.mainFrame;
  return m.framesInSubtree.filter(f => f === m || (f.origin === m.origin && /^http/.test(f.origin)));
};
const manda = (p, x) => {
  for (const f of marcos(p))
    try {
      f.send('traducir', x);
    } catch {} // Se ha ido mientras tanto.
};
const pinta = p => {
  const v = S.deWC.get(p.vista?.webContents)?.v;
  if (!v) return;
  v.pinta();
  if (v.actual !== p || v.abierto?.tipo !== 'traducir') return;
  if (p.traduce?.pedida && !v.abierto.datos.pedida) return v.cierraPanel(['traducir']); // Ya va: que se vea la página.
  v.abierto.datos = ficha(v, p);
  v.alPanel({ traducir: v.abierto.datos });
};
const pon = (p, x) => {
  p.traduce = { ...p.traduce, ...x };
  pinta(p);
};

/// Ha llegado otra página: lo de la anterior ya no vale, pero se recuerda por si es de la misma web y se estaba traduciendo.
function nueva(p) {
  const t = p.traduce;
  t?.corta?.abort();
  p.seguia = t?.pedida ? { web: t.web, de: t.de } : p.seguia;
  p.traduce = null;
}
const ocupada = p => p.traduce?.pedida || p.traduce?.estado === 'baja';
/// Se le pregunta a la página cuando ya tiene algo que leer. Contesta con «traducir-mira».
function mira(p) {
  const wc = p.vista?.webContents;
  if (!posible || !wc || wc.isDestroyed() || !D.origen(wc.getURL())) return;
  if (ocupada(p)) return;
  manda(p, { o: 'mira' });
}
ipcMain.on('traducir-mira', (e, x) => {
  const y = cual(e.sender);
  if (!y || e.senderFrame !== e.sender.mainFrame || ocupada(y.p)) return;
  const { v, p } = y,
    de = idioma(String(x?.texto || '').slice(0, 4000), String(x?.lang || '').slice(0, 40)),
    w = web(p);
  if (!pasos(de)) {
    p.traduce = { de, web: w, estado: '' };
    return pinta(p);
  }
  const deWeb = elegido('webs', w),
    deIdioma = elegido('idiomas', de),
    calla = (deWeb || deIdioma) === 'nunca',
    seguia = !calla && p.seguia?.web === w && p.seguia.de === de;
  p.seguia = null;
  p.traduce = {
    de,
    web: w,
    estado: seguia || (!calla && (deWeb || deIdioma || D.datos().traducir.ofrece)) ? 'ofrece' : '',
  };
  // Sola, solo con lo que ya está bajado: bajar algo siempre se pide.
  if ((seguia || (deWeb || deIdioma) === 'siempre') && !falta(de, v.privada).length) return empieza(v, p, de);
  pinta(p);
});

/// Baja lo que falte y empieza. Lo demás lo va pidiendo la página.
async function empieza(v, p, de = p.traduce?.de) {
  if (!pasos(de) || p.traduce?.estado === 'baja') return;
  if (p.traduce?.pedida) manda(p, { o: 'para' });
  const era = (p.traduce = { ...p.traduce, de, web: web(p), pedida: false, mal: '' });
  if (falta(de, v.privada).length) {
    const corta = new AbortController();
    pon(p, { estado: 'baja', corta, van: 0, total: pesa(falta(de, v.privada)) });
    const este = p.traduce.corta;
    let visto = 0;
    try {
      await P.baja(['traductor', ...pasos(de)], {
        v,
        signal: corta.signal,
        avance: (van, total) => {
          if (p.traduce?.corta !== este || (Date.now() - visto < 200 && van < total)) return;
          visto = Date.now();
          pon(p, { van, total });
        },
      });
    } catch (e) {
      if (p.traduce?.corta === este)
        pon(p, { estado: 'ofrece', corta: null, mal: corta.signal.aborted ? '' : e.para || t('idiomas.noBajado') });
      return;
    }
    if (p.traduce?.corta !== este) return; // Se ha ido a otra página.
  }
  pon(p, { ...era, estado: 'va', pedida: true, corta: null, mal: '' });
  manda(p, { o: 'empieza', a: destino() });
}
/// El original, al momento.
function vuelve(p) {
  if (!p.traduce) return;
  p.traduce.corta?.abort();
  if (p.traduce.pedida) manda(p, { o: 'para' });
  p.seguia = null;
  pon(p, { estado: 'ofrece', pedida: false, corta: null, mal: '' });
}
const traduce = (textos, de, privada) =>
  motor.pide('traduce', {
    motor: P.archivos('traductor', privada),
    pasos: pasos(de).map(k => ({ k, archivos: P.archivos(k, privada) })),
    textos,
  });
/// Solo si esa página se está traduciendo. Vuelve `null` si hay que dejarlo.
ipcMain.handle('traducir-textos', async (e, l) => {
  const y = cual(e.sender),
    era = y?.p.traduce;
  if (!era?.pedida || !marcos(y.p).includes(e.senderFrame)) return null;
  if (!Array.isArray(l) || l.length > TEXTOS || l.some(x => typeof x !== 'string')) return null;
  if (l.reduce((n, x) => n + x.length, 0) > LETRAS) return l.map(() => '');
  try {
    const r = await traduce(l, era.de, y.v.privada);
    if (!y.p.traduce?.pedida || y.p.traduce.de !== era.de) return null;
    if (y.p.traduce.estado === 'va') pon(y.p, { estado: 'si' });
    return r;
  } catch (e) {
    console.error('Traducir:', e.message);
    if (y.p.traduce?.pedida) {
      vuelve(y.p);
      pon(y.p, { mal: t('idiomas.noTraducido') });
    }
    return null;
  }
});

/// Lo que enseña el panel.
function ficha(v, p) {
  const t = p.traduce || {},
    de = t.de || '',
    vale = !!pasos(de);
  return {
    de,
    vale,
    nombre: de && (vale || de === destino()) ? nombre(de) : '',
    a: nombre(destino()),
    estado: t.estado || '',
    pedida: !!t.pedida,
    mal: t.mal || '',
    van: t.van || 0,
    total: t.total || 0,
    pesa: vale ? pesa(falta(de, v.privada)) : 0,
    idiomas: idiomas(),
    web: web(p),
    privada: !!v.privada,
    deWeb: elegido('webs', web(p)),
    deIdioma: vale ? elegido('idiomas', de) : '',
  };
}
/// La página que se ve, si se puede traducir.
const deAqui = v => {
  const p = v.actual;
  return posible && p?.vista && D.origen(p.vista.webContents.getURL()) ? p : null;
};
const ensena = v => {
  const p = deAqui(v);
  if (p) v.abre('traducir', ficha(v, p));
};
/// Lo elegido en el panel.
function hace(v, { o, x } = {}) {
  const p = deAqui(v);
  if (!p) return;
  const de = p.traduce?.de;
  if (o === 'empieza') return empieza(v, p);
  if (o === 'para') return vuelve(p);
  if (o === 'de' && pasos(x)) {
    const pedida = p.traduce?.pedida;
    if (pedida) vuelve(p);
    p.traduce = { ...p.traduce, de: x, estado: p.traduce?.estado || 'ofrece' };
    return pedida ? empieza(v, p, x) : pinta(p);
  }
  if (o === 'idioma' && pasos(de)) elige(v, 'idiomas', de, x);
  if (o === 'web') elige(v, 'webs', web(p), x);
  if (x === 'siempre' && !p.traduce?.pedida) return empieza(v, p);
  pinta(p);
}
/// Lo que ve la barra: «ofrece», «va», «si» o nada.
const estado = p => {
  const e = (posible && p?.traduce?.estado) || '';
  return e === 'baja' ? 'va' : e;
};

/// El texto seleccionado, en el panel. Lo que se escribe en un campo no llega aquí: su menú no lo ofrece.
async function seleccion(v, p, texto) {
  const trozo = texto.slice(0, 5000),
    de = [idioma(trozo), p.traduce?.de].find(l => pasos(l)),
    corta = new AbortController(),
    x = { texto: trozo, de: de ? nombre(de) : '', a: nombre(destino()), pesa: de ? pesa(falta(de, v.privada)) : 0 },
    di = d => {
      if (v.abierto?.datos !== x) return corta.abort();
      Object.assign(x, d);
      v.alPanel({ traduccion: { ...x } });
    };
  v.abre('traduccion', x);
  const va = async () => {
    try {
      if (x.pesa)
        await P.baja(['traductor', ...pasos(de)], {
          v,
          signal: corta.signal,
          avance: (van, total) => di({ van, total }),
        });
      di({ pesa: 0, total: 0 });
      const r = await traduce(
        trozo.split(/\n+/).map(s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')),
        de,
        v.privada,
      );
      di({ sale: r.map(llanas).join('\n') });
    } catch (e) {
      di({ mal: e.para || t('idiomas.noTraducido'), total: 0 });
    }
  };
  v.traduceSeleccion = { x, va };
  if (de && !x.pesa) await va();
}
/// Sin marcas: lo que se lee.
const SIGNOS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const llanas = t =>
  t
    .replace(/<[^>]*>/g, '')
    .replace(/&(#(\d+)|\w+);/g, (m, k, n) => (n ? String.fromCodePoint(Math.min(+n, 0x10ffff)) : (SIGNOS[k] ?? m)))
    .trim();
/// «Traducir», cuando antes hay que bajar algo.
const sigueSeleccion = v => {
  const s = v.traduceSeleccion;
  if (s && v.abierto?.datos === s.x && s.x.pesa && !s.va.ya) {
    s.va.ya = true;
    return s.va();
  }
};

module.exports = {
  destino,
  elegida,
  elige,
  empieza,
  ensena,
  estado,
  ficha,
  hace,
  idiomas,
  llanas,
  mandos,
  mira,
  nombre,
  nueva,
  para: motor.para,
  pasos,
  pieza,
  posible,
  puede: v => !!deAqui(v),
  seleccion,
  sigueSeleccion,
  vivo: motor.vivo,
  vuelve,
};
