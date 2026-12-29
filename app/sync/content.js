'use strict';
// Qué se sincroniza, y cómo pasa de los datos de Ruster al estado que se comparte y al revés.
// Lo que no esté aquí no sale del equipo: ni contraseñas, ni passkeys, ni permisos, ni carpetas, ni la VPN o el proxy.
const C = require('../storage/columns'),
  D = require('../storage/data'),
  M = require('./merge'),
  { nombra } = require('./crypto');

const DIA = 864e5,
  /// Del historial, lo de los últimos días y como mucho tantas páginas.
  DIAS = 90,
  PAGINAS = 3000;
const siNo = v => typeof v === 'boolean',
  uno =
    (...l) =>
    v =>
      l.includes(v);
/// Los ajustes que se llevan, y qué valores se admiten de otro equipo.
const AJUSTES = {
  buscador: v => Object.hasOwn(D.BUSCADORES, v),
  inicio: v => v === '' || (typeof v === 'string' && v.length < 2000 && !!D.origen(v) && !D.reservada(v)),
  restaurar: siNo,
  formaAbrir: uno('normal', 'incognito', 'tor'),
  barra: siNo,
  tema: uno('sistema', 'claro', 'oscuro'),
  tipoInicio: uno('avanzada', 'tradicional'),
  ladoPestanas: uno('arriba', 'izquierda'),
  sinCookies: siNo,
  rechazaGoogle: siNo,
  patrocinados: siNo,
  sinAnunciosMedios: siNo,
  bloqueaTerceros: siNo,
};
const VISTA = ['densidad', 'tamano', 'fondo', 'acento'];

/// Los nombres se calculan una vez: con miles de marcadores, cada ronda los pediría todos.
const nombres = new Map();
function clave(grupo, tipo, ...partes) {
  const k = JSON.stringify([grupo.toString('base64'), tipo, ...partes]);
  if (!nombres.has(k)) {
    if (nombres.size > 5e4) nombres.clear();
    nombres.set(k, nombra(grupo, tipo, ...partes));
  }
  return nombres.get(k);
}

/// El historial por páginas: cuándo se vio por última vez y cuántas veces.
function visitas() {
  const m = new Map(),
    desde = Date.now() - DIAS * DIA;
  for (const { url, titulo, t, n = 1 } of D.datos().historial) {
    if (!(t > desde) || D.reservada(url)) continue;
    const x = m.get(url);
    m.set(url, { titulo: !x || t >= x.t ? titulo : x.titulo, t: Math.max(t, x?.t || 0), n: n + (x?.n || 0) });
  }
  return m;
}
/// Lo que hay ahora en este equipo, para `merge.apunta`.
/// Los marcadores de webs que se abren siempre de incógnito o con Tor no salen de aquí, y que falten no quiere decir que se hayan borrado.
function exporta(grupo, { historial, perdido }) {
  const { columnas, paginas } = C.crudo(),
    d = D.datos(),
    porId = new Map(paginas.map(p => [p.id, p])),
    cosas = new Map(),
    listas = [],
    lista = (es, l) =>
      listas.push({
        es,
        claves: l.map(([k, c]) => {
          cosas.set(k, c);
          return k;
        }),
      });
  lista(
    () => true,
    columnas.map(c => [
      clave(grupo, 'c', c.id),
      {
        _: c.id,
        tipo: c.tipo,
        nombre: c.nombre || '',
        icono: c.icono || '',
        color: c.color || '',
        ...(C.auto(c) ? {} : { orden: c.orden }),
      },
    ]),
  );
  for (const c of columnas) {
    if (C.auto(c)) continue; // Lo fijado y lo ocultado en ellas es del historial de este equipo.
    if (c.id === 'marcadores')
      lista(
        () => true,
        (c.carpetas || []).map(k => [clave(grupo, 'k', k.id), { _: k.id, nombre: k.nombre }]),
      );
    lista(
      _ => _[0] === c.id,
      c.paginas
        .filter(r => porId.has(r.p) && C.vale(porId.get(r.p).url) && !D.reservada(porId.get(r.p).url))
        .map(r => {
          const p = porId.get(r.p);
          return [
            clave(grupo, 'r', c.id, p.url),
            {
              _: [c.id, p.url],
              titulo: p.titulo || '',
              propio: p.propio || '',
              t: Number.isFinite(r.t) ? r.t : 0,
              fija: !!r.fija,
              c: r.c || '',
              solo: !!r.solo,
              m: r.m || '',
            },
          ];
        }),
    );
  }
  for (const k in AJUSTES) if (AJUSTES[k](d[k])) cosas.set(clave(grupo, 'a', k), { _: k, v: d[k] });
  const v = C.vista();
  for (const k of VISTA) cosas.set(clave(grupo, 'a', 'vista.' + k), { _: 'vista.' + k, v: v[k] });
  const vistas = historial ? visitas() : new Map();
  let tope = 0; // Desde cuándo se guarda aquí: lo anterior no se ha borrado, es que no cabe.
  if (historial) {
    const l = [...vistas].sort((a, b) => b[1].t - a[1].t);
    for (const [url, x] of l.slice(0, PAGINAS)) cosas.set(clave(grupo, 'h', url), { _: url, ...x });
    tope = Math.max(
      Date.now() - DIAS * DIA,
      l[PAGINAS]?.[1].t || 0,
      d.historial.length >= 1e4 ? d.historial[0]?.t || 0 : 0,
    );
  }
  return {
    cosas,
    listas,
    noBorra: (k, c) =>
      k[0] === 'a' || (k[0] === 'h' && (!historial || c.t <= tope)) || (k[0] === 'r' && D.reservada(c._[1])),
    /// Cuando no se sabe qué había aquí, lo que otro borró después de ponerse se da por borrado.
    muerta: (k, c, m) => !!perdido && !(c.t > m[0]),
    /// La primera vez que se junta el historial, de cada página vale la visita más reciente.
    gana: (k, c, x) => k[0] === 'h' && c.t > (x.f.t?.[0] || 0),
  };
}
/// Lo viejo del historial se deja caer, esté borrado o no. Sin historial, todo él.
function poda(estado, historial) {
  const desde = Date.now() - DIAS * DIA;
  let n = 0;
  for (const [k, x] of estado)
    if (k[0] === 'h' && (!historial || (M.viva(x) ? !(x.f.t?.[0] > desde) : !(x.m?.[0] > desde)))) {
      estado.delete(k);
      n++;
    }
  return n;
}

const ID = /^[\w-]{1,60}$/,
  cadena = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
/// Pone en este equipo lo que diga el estado. `ajuste` cambia un ajuste como si se hubiera tocado en Ajustes.
/// `huerfanas`: lo que ha habido que recolocar, páginas que se añadieron a una columna que otro equipo borró a la vez.
/// `faltan`: a partir de qué hora se puede poner el historial que ha quedado fuera, porque aquí aún no ha llegado ese día.
function aplica(estado, { grupo, historial, ajuste }) {
  const huerfanas = new Map();
  let faltan = Infinity;
  C.deFuera((d, { auto, asegura, nuevaColumna, viste, pinta, texto, ORDENES }) => {
    const suyas = new Map(d.columnas.map(c => [c.id, c])),
      privadas = lasPrivadas(d),
      puestas = [];
    for (const [, x] of M.vivas(estado, 'c')) {
      let c = suyas.get(x._);
      if (!c) {
        if (x.tipo !== 'propia' || typeof x._ !== 'string' || !ID.test(x._)) continue;
        c = nuevaColumna({ id: x._, nombre: x.nombre });
      }
      if (puestas.includes(c)) continue;
      viste(c, { nombre: x.nombre, icono: typeof x.icono === 'string' ? x.icono : undefined, color: x.color });
      if (c.tipo !== 'propia' && x.nombre === '') c.nombre = ''; // Las de serie, sin nombre, llevan el suyo.
      if (!auto(c) && ORDENES.includes(x.orden)) c.orden = x.orden;
      puestas.push(c);
    }
    // Las de serie no se pueden borrar.
    d.columnas = [...puestas, ...d.columnas.filter(c => c.tipo !== 'propia' && !puestas.includes(c))];
    const m = d.columnas.find(c => c.id === 'marcadores'),
      carpetas = M.vivas(estado, 'k').filter(([, x]) => typeof x._ === 'string' && ID.test(x._) && texto(x.nombre, 60));
    if (carpetas.length || m.carpetas) m.carpetas = carpetas.map(([, x]) => ({ id: x._, nombre: texto(x.nombre, 60) }));

    const de = new Map(d.columnas.filter(c => !auto(c)).map(c => [c.id, []])),
      titulos = new Map();
    for (const [k, x] of M.vivas(estado, 'r')) {
      if (!C.vale(x._[1]) || D.reservada(x._[1])) continue;
      const [id, url] = x._,
        f = estado.get(k).f;
      if (de.has(id)) de.get(id).push(x);
      else huerfanas.set(k, x);
      // El título es de la página, esté en las columnas que esté: vale el último que se haya puesto.
      const y = titulos.get(url) || {};
      for (const n of ['titulo', 'propio'])
        if (f[n] && (!y[n] || M.compara(f[n].slice(1), y[n].slice(1)) > 0)) y[n] = f[n];
      titulos.set(url, y);
    }
    const hay = new Set(de.get('marcadores').map(x => x._[1]));
    for (const x of huerfanas.values())
      if (!hay.has(x._[1])) {
        hay.add(x._[1]);
        de.get('marcadores').push({ ...x, c: '' });
      }
    for (const [id, l] of de) {
      d.columnas.find(c => c.id === id).paginas = l.map(x => {
        const p = asegura(x._[1]),
          y = titulos.get(p.url),
          propio = texto(cadena(y.propio?.[0], 500), 500);
        p.titulo = texto(cadena(y.titulo?.[0], 500), 500) || p.titulo;
        if (propio) p.propio = propio;
        else delete p.propio;
        const r = { p: p.id, t: Number.isFinite(x.t) ? x.t : Date.now(), fija: x.fija === true };
        if (id === 'marcadores') {
          if (x.c && typeof x.c === 'string') r.c = x.c;
          pinta(r, { soloIcono: x.solo, modo: x.m });
        }
        return r;
      });
    }
    for (const x of privadas) {
      const l = (d.columnas.find(c => c.id === x.columna) || m).paginas;
      if (!l.some(r => r.p === x.r.p))
        l.splice(l.findIndex(r => r.p === x.tras) + 1 || (x.tras ? l.length : 0), 0, x.r);
    }
    if (historial) faltan = ponVisitas(d, estado, grupo);
  });
  const d = D.datos(),
    vista = {};
  for (const [, { _, v }] of M.vivas(estado, 'a')) {
    if (Object.hasOwn(AJUSTES, _)) {
      // Uno que aquí no se pueda sincronizar, como un archivo de este equipo de página de inicio, se queda.
      if (AJUSTES[_](v) && AJUSTES[_](d[_]) && d[_] !== v) ajuste(_, v);
    } else if (typeof _ === 'string' && VISTA.includes(_.replace(/^vista\./, ''))) vista[_.slice(6)] = v;
  }
  const v = C.vista();
  if (VISTA.some(k => k in vista && vista[k] !== v[k])) C.ponVista(vista);
  return { huerfanas, faltan };
}
/// Los marcadores de webs que se abren siempre de incógnito o con Tor: como el estado no los lleva, se guardan aparte con el que tienen delante y luego vuelven a su sitio.
function lasPrivadas(d) {
  const url = new Map(d.paginas.map(p => [p.id, p.url]));
  return d.columnas.flatMap(c =>
    C.auto(c)
      ? []
      : c.paginas.flatMap((r, i) =>
          D.reservada(url.get(r.p) || '') ? [{ columna: c.id, r, tras: c.paginas[i - 1]?.p }] : [],
        ),
  );
}
function ponVisitas(d, estado, grupo) {
  const aqui = visitas(),
    ahora = Date.now(),
    fuera = new Set(),
    hasta = new Map(),
    nuevas = [];
  let faltan = Infinity;
  // Solo se quita lo que conste como borrado: lo que falte sin más es que no cabía.
  for (const url of aqui.keys()) {
    const x = estado.get(clave(grupo, 'h', url));
    if (x && !M.viva(x)) fuera.add(url);
  }
  for (const [, x] of M.vivas(estado, 'h')) {
    const url = x._;
    if (!D.origen(url) || D.reservada(url) || !Number.isFinite(x.t)) continue;
    // De más adelante que hoy: o aquel reloj va mal, o va mal el nuestro. No se toca nada hasta que llegue ese día.
    if (x.t > ahora + DIA) {
      faltan = Math.min(faltan, x.t);
      continue;
    }
    const y = aqui.get(url),
      t = x.t,
      n = Number.isSafeInteger(x.n) && x.n > 0 ? Math.min(x.n, 1e6) : 1;
    if (!y || t > y.t) nuevas.push({ url, titulo: cadena(x.titulo, 500) || url, t, n: Math.max(1, n - (y?.n || 0)) });
    else if (t < y.t) hasta.set(url, t);
  }
  if (!fuera.size && !hasta.size && !nuevas.length) return faltan;
  d.historial = [
    ...d.historial.filter(h => !fuera.has(h.url) && !(hasta.has(h.url) && h.t > hasta.get(h.url))),
    ...nuevas,
  ].sort((a, b) => a.t - b.t);
  if (d.historial.length > 1e4) d.historial.splice(0, d.historial.length - 1e4);
  return faltan;
}
/// Al unirse: una carpeta de aquí que se llame como una del grupo es la misma.
function casaCarpetas(estado) {
  const suyas = new Map(M.vivas(estado, 'k').map(([, x]) => [x.nombre, x._])),
    ids = new Set(suyas.values()),
    { columnas } = C.crudo(),
    m = columnas.find(c => c.id === 'marcadores');
  for (const k of m.carpetas || []) {
    const id = suyas.get(k.nombre);
    if (!id || ids.has(k.id)) continue;
    for (const r of m.paginas) if (r.c === k.id) r.c = id;
    k.id = id;
    suyas.delete(k.nombre);
  }
}

// --- la copia de antes ---
/// Lo que la sincronización puede cambiar, tal como está. Sin historial.
const copia = () => {
  const d = D.datos(),
    { columnas, paginas } = C.crudo();
  return JSON.stringify({
    t: Date.now(),
    columnas,
    paginas,
    vista: C.vista(),
    ajustes: Object.fromEntries(Object.keys(AJUSTES).map(k => [k, d[k]])),
  });
};
function restaura(texto, ajuste) {
  const x = JSON.parse(texto);
  if (!Array.isArray(x.columnas) || !Array.isArray(x.paginas)) throw Error('la copia no se entiende');
  C.deFuera(d => {
    d.columnas = x.columnas;
    d.paginas = x.paginas;
  });
  for (const k in AJUSTES) if (AJUSTES[k](x.ajustes?.[k]) && D.datos()[k] !== x.ajustes[k]) ajuste(k, x.ajustes[k]);
  C.ponVista(x.vista);
}

// --- lo que quitan otros ---
/// Todo lo guardado, con lo que haga falta para volver a ponerlo.
function guardadas() {
  const { columnas, paginas } = C.crudo(),
    porId = new Map(paginas.map(p => [p.id, p])),
    carpetas = new Map((columnas.find(c => c.id === 'marcadores').carpetas || []).map(k => [k.id, k.nombre]));
  return columnas.flatMap(c =>
    C.auto(c)
      ? []
      : c.paginas.flatMap(({ p, ...r }) => {
          const x = porId.get(p);
          if (!x) return [];
          const { id, tipo, nombre, icono, color, orden } = c;
          return [
            {
              ...r,
              columna: { id, tipo, nombre, icono, color, orden },
              url: x.url,
              titulo: x.titulo,
              propio: x.propio,
              ...(carpetas.has(r.c) ? { carpeta: { id: r.c, nombre: carpetas.get(r.c) } } : {}),
            },
          ];
        }),
  );
}
/// De las que había, las que ya no están en ninguna parte. Pasar una de columna no es quitarla.
function quitadas(antes) {
  const hay = new Set(guardadas().map(x => x.url));
  return antes.filter(x => !hay.has(x.url));
}
/// Las vuelve a poner donde estaban, con su columna y su carpeta si tampoco están. Lo que haya ahora no se toca.
function recupera(l) {
  C.deFuera((d, { auto, asegura, nuevaColumna, pinta, ORDENES }) => {
    const m = d.columnas.find(c => c.id === 'marcadores');
    for (const x of l) {
      if (!C.vale(x.url)) continue;
      let c = d.columnas.find(c => c.id === x.columna.id);
      if (!c && x.columna.tipo === 'propia') {
        c = nuevaColumna(x.columna);
        if (ORDENES.includes(x.columna.orden)) c.orden = x.columna.orden;
        d.columnas.push(c);
      }
      if (!c || auto(c)) c = m;
      const habia = d.paginas.some(p => p.url === x.url),
        p = asegura(x.url, x.titulo);
      if (!habia && x.propio) p.propio = x.propio;
      if (c.paginas.some(r => r.p === p.id)) continue;
      const r = { p: p.id, t: x.t, fija: x.fija === true };
      if (c === m) {
        pinta(r, { soloIcono: x.solo, modo: x.m });
        if (x.carpeta) {
          let k = (m.carpetas ||= []).find(k => k.id === x.carpeta.id || k.nombre === x.carpeta.nombre);
          if (!k) m.carpetas.push((k = { ...x.carpeta }));
          r.c = k.id;
        }
      }
      c.paginas.push(r);
    }
  });
}
const cuantas = () => C.crudo().columnas.reduce((n, c) => n + (C.auto(c) ? 0 : c.paginas.length), 0);
module.exports = {
  AJUSTES,
  exporta,
  poda,
  aplica,
  casaCarpetas,
  copia,
  restaura,
  guardadas,
  quitadas,
  recupera,
  cuantas,
};
