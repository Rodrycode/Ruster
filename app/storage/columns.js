'use strict';
// Las columnas de la página de inicio. Cada página se guarda una vez en `paginas`, y cada columna apunta cuáles tiene y en qué orden.
// Historial y Más visitado salen del historial: aquí solo se apunta qué se ha fijado u ocultado en ellas, y el historial no se toca.
const { randomUUID } = require('crypto');
const D = require('./data'),
  { t } = require('../i18n');

const SISTEMA = [
    { id: 'historial', tipo: 'historial', icono: 'reloj' },
    { id: 'frecuentes', tipo: 'frecuentes', icono: 'grafica' },
    { id: 'marcadores', tipo: 'marcadores', icono: 'marcador' },
  ],
  /// Así se llamaban en los datos hasta la 0.8.3. Ahora su nombre se guarda vacío, salvo que el usuario les haya puesto otro (sin traducir: es lo que hay en el disco).
  ANTES = { historial: 'Historial', frecuentes: 'Más visitado', marcadores: 'Marcadores' },
  /// Suaves y que casan entre sí. Cada columna nueva coge el primero que no lleve otra.
  COLORES = [
    ['#7b93db', t('columnas.colores.azul')],
    ['#e3a27a', t('columnas.colores.melocoton')],
    ['#dc8fa3', t('columnas.colores.rosa')],
    ['#82b596', t('columnas.colores.salvia')],
    ['#a993d6', t('columnas.colores.lavanda')],
    ['#72b3bd', t('columnas.colores.agua')],
    ['#cfb36c', t('columnas.colores.arena')],
    ['#c98cc0', t('columnas.colores.malva')],
    ['#93a1b5', t('columnas.colores.pizarra')],
  ],
  ORDENES = ['manual', 'nombre', 'fecha'],
  /// Cómo se abre un marcador. Sin nada, como la ventana en la que se pulse.
  MODOS = ['incognito', 'tor'],
  VISTA = {
    densidad: ['compacta', 'normal', 'amplia'],
    tamano: ['pequeno', 'normal', 'grande'],
    fondo: ['violeta', 'oceano', 'bosque', 'atardecer', 'cereza', 'grafito'],
  },
  ANCHO = [220, 900],
  /// Las que enseña Más visitado.
  TOPE = 100;
const auto = c => c.tipo === 'historial' || c.tipo === 'frecuentes',
  /// Que empiece bien no basta: una que no se pueda leer rompería las sugerencias y todo lo que la mire.
  vale = u => {
    if (typeof u !== 'string' || !/^(https?|ruster):\/\//i.test(u)) return false;
    try {
      return !!new URL(u);
    } catch {
      return false;
    }
  },
  texto = (t, n) =>
    String(t ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, n),
  color = x => (/^#[0-9a-f]{6}$/i.test(x) ? x : '');
/// Las de serie salen en el idioma de Ruster; las demás, como las haya llamado el usuario.
const deSerie = c => Object.hasOwn(ANTES, c.id),
  llama = c => c.nombre || (deSerie(c) ? t('columnas.' + c.id) : t('columnas.nueva')),
  /// Lo que se guarda: si es el nombre de serie, nada.
  nombrada = (c, nombre) => (deSerie(c) && [ANTES[c.id], t('columnas.' + c.id)].includes(nombre) ? '' : nombre);
const nuevaColumna = ({ id = randomUUID(), tipo = 'propia', nombre, icono, color: k }) => ({
  id,
  tipo,
  nombre: texto(nombre, 60) || (Object.hasOwn(ANTES, id) ? '' : t('columnas.nueva')),
  icono: texto(icono, 16),
  color: color(k),
  ancho: 0, // El de serie, igual para todas.
  contraida: false,
  ...(auto({ tipo }) ? { fijas: [], ocultas: [] } : { orden: 'manual', paginas: [] }),
});

const libre = l => (COLORES.find(([k]) => !l.some(c => c.color === k)) || COLORES[l.length % COLORES.length])[0];
/// Los datos, con las columnas de serie puestas. Los favoritos de las versiones anteriores pasan a Marcadores.
function datos() {
  const d = D.datos();
  if (!d.columnas) {
    d.columnas = SISTEMA.map(nuevaColumna);
    d.paginas = [];
  }
  for (const c of d.columnas) {
    c.color ||= libre(d.columnas);
    if (deSerie(c) && c.nombre === ANTES[c.id]) c.nombre = '';
  }
  if (d.favoritos) {
    const l = d.favoritos;
    delete d.favoritos;
    junta(
      d.columnas.find(c => c.id === 'marcadores'),
      l,
    );
    D.guardar();
  }
  return d;
}
const columna = id => datos().columnas.find(c => c.id === id),
  organizativa = id => {
    const c = columna(id);
    return c && !auto(c) ? c : null;
  };

// Para encontrar una página por su dirección o su identificador sin recorrerlas todas.
let porUrl, porId, lista, cuantas;
function indice() {
  const l = datos().paginas;
  if (l !== lista || l.length !== cuantas) {
    porUrl = new Map(l.map(p => [p.url, p]));
    porId = new Map(l.map(p => [p.id, p]));
    lista = l;
    cuantas = l.length;
  }
  return { porUrl, porId };
}
const pagina = url => indice().porUrl.get(url),
  dePagina = id => indice().porId.get(id);
function asegura(url, titulo) {
  let p = pagina(url);
  if (!p) {
    p = { id: randomUUID(), url, titulo: '' };
    datos().paginas.push(p);
    porUrl.set(url, p);
    porId.set(p.id, p);
    cuantas++;
  }
  // Sin título todavía, la barra da la dirección: no cuenta como título.
  if (!p.titulo && titulo && titulo !== url) p.titulo = texto(titulo, 500);
  return p;
}
/// Añade al final las que no estén ya, y dice cuántas eran nuevas.
function junta(c, l) {
  const hay = new Set(c.paginas.map(r => r.p));
  let n = 0;
  for (const x of l) {
    if (!vale(x?.url)) continue;
    const p = asegura(x.url, x.titulo);
    if (hay.has(p.id)) continue;
    hay.add(p.id);
    c.paginas.push({ p: p.id, t: Date.now(), fija: false });
    n++;
  }
  return n;
}

// Cada cambio en la organización se puede deshacer mientras Ruster siga abierto.
const hechos = [];
let aviso = () => {};
const foto = () => JSON.stringify([datos().paginas, datos().columnas]);
/// Quita lo que ya no lleva a ninguna parte: páginas sin columna, y lo fijado u ocultado de visitas que se han borrado.
function limpia() {
  const d = datos(),
    usadas = new Set(d.columnas.flatMap(c => (auto(c) ? [] : c.paginas.map(r => r.p)))),
    visto = new Set(d.historial.map(h => h.url));
  d.paginas = d.paginas.filter(p => usadas.has(p.id) || (p.propio && visto.has(p.url)));
  const m = d.columnas.find(c => c.id === 'marcadores'),
    hay = new Set((m.carpetas || []).map(k => k.id));
  for (const r of m.paginas) if (r.c && !hay.has(r.c)) delete r.c;
  for (const c of d.columnas) if (auto(c)) for (const k of ['fijas', 'ocultas']) c[k] = c[k].filter(u => visto.has(u));
}
/// Sin `dice`, el cambio no se puede deshacer: es solo de aspecto.
function cambia(dice, f) {
  const antes = foto(),
    r = f();
  limpia();
  if (foto() === antes) return r;
  if (dice) {
    hechos.push({ dice, antes });
    if (hechos.length > 30) hechos.shift();
  }
  D.guardar();
  aviso();
  return r;
}
function deshace() {
  const h = hechos.pop();
  if (!h) return '';
  const d = datos(),
    ahora = new Map(d.columnas.map(c => [c.id, c])),
    [paginas, columnas] = JSON.parse(h.antes);
  d.paginas = paginas;
  // El aspecto se queda como esté: solo vuelve la organización.
  d.columnas = columnas.map(c => {
    const { nombre, icono, color, ancho, contraida } = ahora.get(c.id) || c;
    return { ...c, nombre, icono, color, ancho, contraida };
  });
  limpia();
  D.guardar();
  aviso();
  return h.dice;
}
/// Al borrar visitas, que no quede rastro de ellas en lo fijado y lo ocultado.
function olvidaVisitas() {
  limpia();
  D.guardar();
  aviso();
}

/// Lo que dice el historial de cada dirección: título, última visita y cuántas. De la más antigua a la más reciente.
function visitas() {
  const m = new Map();
  for (const { url, titulo, t, n = 1 } of D.datos().historial) {
    const x = m.get(url);
    if (x) m.delete(url);
    m.set(url, { url, titulo, t, n: n + (x?.n || 0) });
  }
  return m;
}
/// El que haya puesto el usuario, el que tenía al guardarla o el de la última visita.
const mostrado = (p, v) => p?.propio || p?.titulo || v?.titulo || p?.url || v?.url,
  fila = (url, p, v, r) => ({
    url,
    titulo: mostrado(p, v),
    propio: !!p?.propio,
    t: v?.t || 0,
    n: v?.n || 0,
    puesta: r?.t || 0,
    fija: !!r?.fija,
    ...(r?.c ? { carpeta: r.c } : {}),
    ...(r?.solo ? { soloIcono: true } : {}),
    ...(MODOS.includes(r?.m) ? { modo: r.m } : {}),
  });
const masVistas = m => [...m.values()].sort((a, b) => b.n - a.n || b.t - a.t).slice(0, TOPE);
/// Las relaciones de una columna, en el orden en que se ven: las fijadas, siempre antes.
function ordenadas(c, m = visitas()) {
  const l = [...c.paginas],
    nombre = r => {
      const p = dePagina(r.p);
      return mostrado(p, m.get(p.url));
    };
  if (c.orden === 'nombre') l.sort((a, b) => nombre(a).localeCompare(nombre(b), t.locale, { numeric: true }));
  if (c.orden === 'fecha') l.sort((a, b) => b.t - a.t);
  return [...l.filter(r => r.fija), ...l.filter(r => !r.fija)];
}
function filas(c, m, vistas = masVistas(m)) {
  if (!auto(c))
    return ordenadas(c, m).map(r => {
      const p = dePagina(r.p);
      return fila(p.url, p, m.get(p.url), r);
    });
  const no = new Set([...c.ocultas, ...c.fijas]),
    l = (c.tipo === 'historial' ? [...m.values()].reverse() : vistas).filter(v => !no.has(v.url));
  return [
    ...c.fijas.filter(u => m.has(u)).map(u => fila(u, pagina(u), m.get(u), { fija: true })),
    ...l.map(v => fila(v.url, pagina(v.url), v)),
  ];
}
/// Todas las columnas con lo que se ve en ellas. Del historial solo van las `n` primeras.
function todas(n = 200) {
  const m = visitas(),
    vistas = masVistas(m);
  return datos().columnas.map(c => {
    const { id, tipo, icono, color, ancho, contraida, orden } = c,
      l = filas(c, m, vistas);
    return {
      id,
      tipo,
      nombre: llama(c),
      icono,
      color,
      ancho,
      contraida,
      orden,
      auto: auto(c),
      ocultas: c.ocultas?.length || 0,
      total: l.length,
      paginas: tipo === 'historial' ? l.slice(0, n) : l,
    };
  });
}
/// Las últimas páginas visitadas, para la página de inicio tradicional. Las ocultas en Historial, aquí tampoco.
function recientes(n = 8) {
  const no = new Set(columna('historial').ocultas);
  return [...visitas().values()]
    .reverse()
    .filter(v => !no.has(v.url))
    .slice(0, n)
    .map(v => ({ url: v.url, titulo: mostrado(pagina(v.url), v) }));
}
/// Los marcadores, para la barra y para sacarlos a un archivo.
const marcadores = () => {
    const m = columna('marcadores');
    return m.paginas.length ? filas(m, new Map()) : [];
  },
  /// Si hay algo que enseñar en la barra: un marcador o una carpeta, aunque esté vacía.
  hayMarcadores = () => {
    const m = columna('marcadores');
    return m.paginas.length > 0 || !!m.carpetas?.length;
  },
  /// Todo lo guardado, esté en la columna que esté.
  guardadas = () => {
    const ids = new Set(datos().columnas.flatMap(c => (auto(c) ? [] : c.paginas.map(r => r.p))));
    return datos()
      .paginas.filter(p => ids.has(p.id))
      .map(p => ({ url: p.url, titulo: mostrado(p) }));
  };
/// En qué columnas del usuario está.
const donde = url => {
  const id = pagina(url)?.id;
  return id
    ? datos()
        .columnas.filter(c => !auto(c) && c.paginas.some(r => r.p === id))
        .map(c => c.id)
    : [];
};
function busca(q) {
  const trozos = texto(q, 200).toLowerCase().split(' ').filter(Boolean);
  if (!trozos.length) return [];
  const m = visitas(),
    top = new Set(masVistas(m).map(v => v.url)),
    ocultas = Object.fromEntries(['historial', 'frecuentes'].map(id => [id, new Set(columna(id).ocultas)])),
    sitios = new Map(),
    l = [];
  for (const c of datos().columnas)
    if (!auto(c)) for (const { p } of c.paginas) sitios.set(p, [...(sitios.get(p) || []), c.id]);
  for (const url of new Set([...datos().paginas.map(p => p.url), ...m.keys()])) {
    const p = pagina(url),
      v = m.get(url),
      f = fila(url, p, v),
      dice = `${f.titulo} ${p?.titulo || ''} ${v?.titulo || ''}`.toLowerCase(),
      dir = url.toLowerCase();
    if (!trozos.every(x => dice.includes(x) || dir.includes(x))) continue;
    const suyas = sitios.get(p?.id) || [],
      en = [...suyas];
    if (v && !ocultas.historial.has(url)) en.push('historial');
    if (top.has(url) && !ocultas.frecuentes.has(url)) en.push('frecuentes');
    if (!en.length) continue; // Oculta en todas partes: tampoco se enseña aquí.
    const empieza = f.titulo.toLowerCase().startsWith(trozos[0]) || D.huesped(url).startsWith(trozos[0]);
    l.push({ ...f, en, peso: (suyas.length ? 1000 : 0) + (empieza ? 500 : 0) + Math.min(400, f.n) });
  }
  return l
    .sort((a, b) => b.peso - a.peso || b.t - a.t)
    .slice(0, 50)
    .map(({ peso, ...x }) => x);
}

// Lo que se hace con una página.
const nombreDe = url => t('columnas.comillas', { nombre: texto(mostrado(pagina(url), visitas().get(url)) || url, 40) });
/// La pone en una columna del usuario, una sola vez. `antes`: la dirección de la que tendrá debajo, o null para el final.
/// Sin `antes`, si ya estaba no se mueve. Con `de`, sale de esa otra columna; de las automáticas no sale nunca.
/// `carpeta` solo cuenta en Marcadores: la suya, o vacía para dejarla suelta. Si no viene, sigue donde estuviera.
function pon({ url, titulo, a, de, antes, carpeta, soloIcono, modo }) {
  const c = organizativa(a),
    o = de && de !== a ? organizativa(de) : null;
  if (!c || !vale(url)) return false;
  return cambia(t('columnas.hecho.pon', { pagina: nombreDe(url), columna: llama(c) }), () => {
    const p = asegura(url, titulo || visitas().get(url)?.titulo);
    // Colocar una a mano deja la columna en orden manual, partiendo del que se estaba viendo.
    if (antes !== undefined && c.orden !== 'manual') {
      c.paginas = ordenadas(c);
      c.orden = 'manual';
    }
    const i = c.paginas.findIndex(r => r.p === p.id);
    if (i < 0 || (antes !== undefined && antes !== url)) {
      const r = i < 0 ? { p: p.id, t: Date.now(), fija: false } : c.paginas.splice(i, 1)[0],
        j = antes ? c.paginas.findIndex(r => dePagina(r.p).url === antes) : -1;
      c.paginas.splice(j < 0 ? c.paginas.length : j, 0, r);
    }
    if (c.id === 'marcadores') {
      const r = c.paginas.find(r => r.p === p.id);
      if (carpeta !== undefined) enCarpeta(r, carpeta);
      pinta(r, { soloIcono, modo });
    }
    if (o) o.paginas = o.paginas.filter(r => r.p !== p.id);
    return true;
  });
}
/// De una columna del usuario se quita; en una automática solo se oculta.
function quita(url, id) {
  const c = columna(id);
  if (!c) return false;
  return cambia(t('columnas.hecho.quita', { pagina: nombreDe(url), columna: llama(c) }), () => {
    if (auto(c)) {
      c.fijas = c.fijas.filter(u => u !== url);
      if (!c.ocultas.includes(url)) c.ocultas.push(url);
    } else {
      const p = pagina(url)?.id;
      c.paginas = c.paginas.filter(r => r.p !== p);
    }
    return true;
  });
}
function fija(url, id, si) {
  const c = columna(id);
  if (!c) return false;
  return cambia(t(si ? 'columnas.hecho.fija' : 'columnas.hecho.suelta', { pagina: nombreDe(url) }), () => {
    if (auto(c)) {
      c.fijas = c.fijas.filter(u => u !== url);
      if (si) c.fijas.push(url);
    } else {
      const p = pagina(url)?.id,
        r = c.paginas.find(r => r.p === p);
      if (r) r.fija = !!si;
    }
    return true;
  });
}
/// El título que se enseña, en todas las columnas. Vacío, vuelve el de la página.
function titula(url, titulo) {
  const v = visitas().get(url);
  if (!vale(url) || (!pagina(url) && !v)) return false;
  return cambia(t('columnas.hecho.titula', { pagina: nombreDe(url) }), () => {
    const p = asegura(url, v?.titulo),
      nuevo = texto(titulo, 500);
    delete p.propio;
    if (nuevo && nuevo !== mostrado(p, v)) p.propio = nuevo;
    return true;
  });
}

// Lo que se hace con una columna.
function crea(x) {
  const c = nuevaColumna({
    nombre: x?.nombre,
    icono: x?.icono ?? 'carpeta',
    color: x?.color || libre(datos().columnas),
  });
  return cambia(t('columnas.hecho.crea', { columna: llama(c) }), () => {
    datos().columnas.push(c);
    return c.id;
  });
}
/// Solo el aspecto, y solo lo que venga.
function viste(c, x) {
  const nombre = texto(x.nombre, 60);
  if (nombre) c.nombre = nombrada(c, nombre);
  if (x.icono !== undefined) c.icono = texto(x.icono, 16);
  c.color = color(x.color) || c.color;
  if (x.ancho !== undefined) c.ancho = +x.ancho ? Math.round(Math.max(ANCHO[0], Math.min(ANCHO[1], +x.ancho))) : 0;
  if (x.contraida !== undefined) c.contraida = !!x.contraida;
}
function ajusta(id, x) {
  const c = columna(id);
  if (!c) return false;
  if (!auto(c) && ORDENES.includes(x.orden))
    cambia(t('columnas.hecho.ordena', { columna: llama(c) }), () => {
      c.orden = x.orden;
    });
  return cambia('', () => {
    viste(c, x);
    return true;
  });
}
/// Todas al ancho de serie.
const iguala = () =>
  cambia('', () => {
    for (const c of datos().columnas) c.ancho = 0;
    return true;
  });
/// La pone delante de la columna `antes`, o la última.
function mueve(id, antes) {
  const c = columna(id);
  if (!c || id === antes) return false;
  return cambia(t('columnas.hecho.mueve', { columna: llama(c) }), () => {
    const l = datos().columnas.filter(x => x !== c),
      i = l.findIndex(x => x.id === antes);
    l.splice(i < 0 ? l.length : i, 0, c);
    datos().columnas = l;
    return true;
  });
}
function elimina(id) {
  const c = columna(id);
  if (c?.tipo !== 'propia') return false;
  return cambia(t('columnas.hecho.elimina', { columna: llama(c) }), () => {
    datos().columnas = datos().columnas.filter(x => x !== c);
    return true;
  });
}
function vacia(id) {
  const c = organizativa(id);
  if (!c) return false;
  return cambia(t('columnas.hecho.vacia', { columna: llama(c) }), () => {
    c.paginas = [];
    if (c.carpetas) c.carpetas = [];
    return true;
  });
}
function ensenaOcultas(id) {
  const c = columna(id);
  if (!c || !auto(c)) return false;
  return cambia(t('columnas.hecho.ocultas', { columna: llama(c) }), () => {
    c.ocultas = [];
    return true;
  });
}

// Las carpetas de los marcadores, de un solo nivel. Las páginas siguen todas en la columna, y cada una apunta en `c` a la suya.
const carpetas = () => (columna('marcadores').carpetas || []).map(({ id, nombre }) => ({ id, nombre })),
  carpeta = id => columna('marcadores').carpetas?.find(k => k.id === id);
function enCarpeta(r, id) {
  if (id && carpeta(id)) r.c = id;
  else delete r.c;
}
/// Lo que es del marcador y no de la página: que en la barra salga solo su icono, y cómo se abre. Solo lo que venga.
function pinta(r, { soloIcono, modo }) {
  if (soloIcono !== undefined) {
    if (soloIcono === true) r.solo = true;
    else delete r.solo;
  }
  if (modo !== undefined) {
    if (MODOS.includes(modo)) r.m = modo;
    else delete r.m;
  }
}
/// Cómo se abre el marcador de esa dirección, o vacío.
const modoDe = url => {
    const id = pagina(url)?.id,
      m = id && columna('marcadores').paginas.find(r => r.p === id)?.m;
    return MODOS.includes(m) ? m : '';
  },
  /// Las webs con algún marcador que se abre con Tor: a esas no se les pide nada por la conexión normal.
  deTor = () =>
    new Set(
      columna('marcadores')
        .paginas.filter(r => r.m === 'tor')
        .map(r => D.origen(dePagina(r.p)?.url || '')),
    );
/// La que tenga ese nombre o, si no hay ninguna, una nueva.
function carpetaDe(nombre) {
  const n = texto(nombre, 60) || t('comun.carpeta'),
    l = (columna('marcadores').carpetas ||= []);
  let k = l.find(x => x.nombre === n);
  if (!k) l.push((k = { id: randomUUID(), nombre: n }));
  return k.id;
}
const creaCarpeta = nombre =>
  cambia(t('columnas.hecho.carpetaCrea', { carpeta: texto(nombre, 40) }), () => carpetaDe(nombre));
function nombraCarpeta(id, nombre) {
  const k = carpeta(id),
    n = texto(nombre, 60);
  if (!k || !n) return false;
  return cambia(t('columnas.hecho.carpetaNombra', { carpeta: k.nombre }), () => {
    k.nombre = n;
    return true;
  });
}
/// Lo que lleva dentro se queda suelto o, con `todo`, se quita también.
function quitaCarpeta(id, todo) {
  const k = carpeta(id),
    m = columna('marcadores');
  if (!k) return false;
  return cambia(t('columnas.hecho.carpetaQuita', { carpeta: k.nombre }), () => {
    if (todo) m.paginas = m.paginas.filter(r => r.c !== id);
    m.carpetas = m.carpetas.filter(x => x !== k);
    return true;
  });
}
/// Delante de la carpeta `antes`, o la última.
function mueveCarpeta(id, antes) {
  const k = carpeta(id),
    m = columna('marcadores');
  if (!k || id === antes) return false;
  return cambia(t('columnas.hecho.carpetaMueve', { carpeta: k.nombre }), () => {
    const l = m.carpetas.filter(x => x !== k),
      i = l.findIndex(x => x.id === antes);
    l.splice(i < 0 ? l.length : i, 0, k);
    m.carpetas = l;
    return true;
  });
}
/// Cambia el nombre, la dirección o la carpeta de un marcador, sin moverlo de sitio.
function editaMarcador(url, { titulo, url: nueva = url, carpeta: a, soloIcono, modo }) {
  const m = columna('marcadores'),
    r = m.paginas.find(r => r.p === pagina(url)?.id);
  if (!r || !vale(nueva)) return false;
  return cambia(t('columnas.hecho.edita', { pagina: nombreDe(url) }), () => {
    const p = asegura(nueva, titulo),
      t = texto(titulo, 500);
    // Si la dirección nueva ya estaba en otro marcador, se queda solo este.
    m.paginas = m.paginas.filter(x => x === r || x.p !== p.id);
    r.p = p.id;
    if (t && t !== mostrado(p)) {
      delete p.propio;
      if (t !== p.titulo) p.propio = t;
    }
    if (a !== undefined) enCarpeta(r, a);
    pinta(r, { soloIcono, modo });
    return true;
  });
}

/// Los de un archivo de otro navegador, cada uno en la carpeta que diga. Los que ya estuvieran se quedan donde estaban.
const anade = l =>
  cambia(t('columnas.hecho.importa'), () => {
    const c = columna('marcadores'),
      habia = new Set(c.paginas),
      n = junta(c, l),
      nuevas = new Map(c.paginas.filter(r => !habia.has(r)).map(r => [r.p, r]));
    for (const x of l) {
      const r = x.carpeta && nuevas.get(pagina(x.url)?.id);
      if (r && !r.c) r.c = carpetaDe(x.carpeta);
    }
    return n;
  });
/// Lo que deja la página de Marcadores: la lista entera, con los títulos y las direcciones que se hayan cambiado.
function ponMarcadores(l) {
  return cambia(t('columnas.hecho.cambia'), () => {
    const c = columna('marcadores'),
      antes = new Map(c.paginas.map(r => [r.p, r])),
      hay = new Set();
    c.orden = 'manual';
    c.paginas = [];
    for (const x of l) {
      if (!vale(x?.url)) continue;
      const p = asegura(x.url, x.titulo),
        t = texto(x.titulo, 500);
      if (hay.has(p.id)) continue;
      hay.add(p.id);
      if (t && t !== mostrado(p)) {
        delete p.propio;
        if (t !== p.titulo) p.propio = t;
      }
      const r = antes.get(p.id) || { p: p.id, t: Date.now(), fija: false };
      if (x.carpeta !== undefined) enCarpeta(r, x.carpeta);
      pinta(r, x);
      c.paginas.push(r);
    }
  });
}

// El aspecto de la página, y llevárselo todo a otro equipo.
const vista = () => ({
  densidad: 'compacta',
  tamano: 'normal',
  fondo: 'violeta',
  acento: '',
  ...D.datos().vistaInicio,
});
function ponVista(x) {
  const v = vista();
  for (const k in VISTA) if (VISTA[k].includes(x?.[k])) v[k] = x[k];
  if (x?.acento !== undefined) v.acento = color(x.acento);
  D.datos().vistaInicio = v;
  D.guardar();
  aviso();
}
/// Sin lo fijado ni lo ocultado en las automáticas: eso es del historial, que no sale de este equipo.
const saca = () => {
  const { columnas, paginas } = datos(),
    ids = new Set(columnas.flatMap(c => (auto(c) ? [] : c.paginas.map(r => r.p))));
  return JSON.stringify(
    {
      ruster: 'columnas',
      version: 1,
      vista: vista(),
      paginas: paginas.filter(p => ids.has(p.id)),
      columnas: columnas.map(({ fijas, ocultas, ...c }) => c),
    },
    null,
    1,
  );
};
/// Junta lo del archivo con lo que haya: las columnas que ya están se completan y no se pierde nada. Devuelve cuántas páginas añade, o null si no es un archivo de estos.
function trae(archivo) {
  let x;
  try {
    x = JSON.parse(archivo);
  } catch {
    return null;
  }
  if (x?.ruster !== 'columnas' || !Array.isArray(x.columnas) || !Array.isArray(x.paginas)) return null;
  const suyas = new Map(x.paginas.filter(p => vale(p?.url)).map(p => [p.id, p]));
  const n = cambia(t('columnas.hecho.trae'), () => {
    const d = datos(),
      puestas = [];
    let n = 0;
    for (const y of x.columnas) {
      if (!y || typeof y.id !== 'string') continue;
      let c = columna(y.id);
      if (!c) {
        if (y.tipo !== 'propia') continue;
        c = nuevaColumna({ id: y.id.slice(0, 60), nombre: y.nombre });
        d.columnas.push(c);
      }
      if (puestas.includes(c)) continue;
      puestas.push(c);
      viste(c, y);
      if (auto(c) || !Array.isArray(y.paginas)) continue;
      if (ORDENES.includes(y.orden)) c.orden = y.orden;
      const l = y.paginas.map(r => [r, suyas.get(r?.p)]).filter(([, p]) => p),
        habia = new Set(c.paginas),
        // Las carpetas se juntan por su nombre.
        suya = new Map(
          c.id === 'marcadores' && Array.isArray(y.carpetas)
            ? y.carpetas.filter(k => texto(k?.nombre, 60)).map(k => [k.id, carpetaDe(k.nombre)])
            : [],
        );
      n += junta(
        c,
        l.map(([, p]) => p),
      );
      for (const [r, p] of l) {
        const q = pagina(p.url),
          z = c.paginas.find(z => z.p === q.id);
        if (r.fija === true) z.fija = true;
        if (!habia.has(z) && suya.has(r.c)) z.c = suya.get(r.c);
        if (!habia.has(z) && c.id === 'marcadores') pinta(z, { soloIcono: r.solo, modo: r.m });
        if (+r.t > 0) z.t = Math.min(z.t, +r.t);
        if (p.propio && !q.propio) q.propio = texto(p.propio, 500);
      }
    }
    d.columnas = [...puestas, ...d.columnas.filter(c => !puestas.includes(c))];
    return n;
  });
  ponVista(x.vista);
  return n;
}
/// Para sync/content.js: cambia lo que haga falta de golpe. Lo de antes ya no se puede deshacer: volvería a poner lo que otro equipo quitó.
function deFuera(f) {
  f(datos(), { auto, asegura, nuevaColumna, viste, pinta, texto, ORDENES });
  limpia();
  hechos.length = 0;
  D.guardar();
  aviso();
}
module.exports = {
  COLORES,
  vale,
  auto,
  deFuera,
  /// Las columnas y las páginas tal como se guardan.
  crudo: () => {
    const { columnas, paginas } = datos();
    return { columnas, paginas };
  },
  todas,
  recientes,
  marcadores,
  hayMarcadores,
  guardadas,
  donde,
  busca,
  pon,
  quita,
  fija,
  titula,
  crea,
  ajusta,
  iguala,
  mueve,
  elimina,
  vacia,
  ensenaOcultas,
  anade,
  ponMarcadores,
  carpetas,
  creaCarpeta,
  nombraCarpeta,
  quitaCarpeta,
  mueveCarpeta,
  editaMarcador,
  modoDe,
  deTor,
  vista,
  ponVista,
  saca,
  trae,
  deshace,
  olvidaVisitas,
  /// Qué se puede deshacer ahora.
  ultimo: () => hechos.at(-1)?.dice || '',
  /// Las del usuario, para el menú de la estrella.
  propias: () =>
    datos()
      .columnas.filter(c => !auto(c))
      .map(c => ({ ...c, nombre: llama(c) })),
  /// Lo pone window.js: qué hacer cuando cambia algo.
  alCambiar: f => {
    aviso = f;
  },
};
