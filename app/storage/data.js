'use strict';
// Lo que se guarda en disco: ajustes, historial, columnas, sesión y contraseñas (cifradas con el llavero del sistema).
const { app, safeStorage } = require('electron'),
  { createHash } = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  M = require('./search-engines');
const { BUSCADORES } = M;
const { DE_MAYORES, convierte } = require('./categories');
const carpeta = () => app.getPath('userData');
/// Crea una carpeta y las que falten por encima. El `recursive` de Node se queda en un bucle sin fin con rutas imposibles, como /proc/nada.
function crea(d, mode = 0o777) {
  if (fs.existsSync(d)) return;
  const p = path.dirname(d);
  if (p !== d) crea(p, mode);
  try {
    fs.mkdirSync(d, { mode });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
}
const PORDEFECTO = {
  historial: [],
  columnas: null, // Las lleva columns.js, con sus páginas y el aspecto de la página de inicio.
  paginas: [],
  vistaInicio: {},
  sesion: [], // Las ventanas abiertas, con sus pestañas y sus grupos: windows/saved-session.js.
  barra: true,
  buscador: 'Google',
  propios: M.DE_SERIE, // Los buscadores del usuario, con su atajo: search-engines.js.
  restaurar: false,
  inicio: '',
  carpeta: '',
  carpetaTor: '',
  carpetaIncognito: '',
  preguntar: false,
  sinEscudo: [],
  conEscudo: [],
  permisos: {},
  aparatos: [], // Los USB, HID y puertos serie que se han dado a cada web.
  sinClaves: [],
  sinDirecciones: [], // Webs donde no se ofrece guardar los datos de contacto: storage/addresses.js.
  generador: { largo: 20, simbolos: true }, // Cómo son las contraseñas que se proponen: storage/password-generator.js.
  vpnWebs: {}, // Webs que rechazan la VPN y el país con el que entraron. Lo lleva network/vpn-refused.js.
  sinceras: [], // Webs a las que hay que decir que Ruster es Electron. Las aprende network/learned-sites.js.
  sinHttps: {}, // Webs que no se pueden abrir cifradas y cuándo se vio. Lo lleva network/https.js.
  avisaSinCifrar: false, // Preguntar antes de abrir una web sin cifrar.
  paises: null, // Desde qué países se puede navegar y cuándo se comprobó: network/countries.js.
  vpn: '', // El país por el que sale todo Ruster, si se ha elegido: network/vpn.js.
  vpnPropias: [], // Las que añade el usuario, con su clave cifrada: network/own-vpn.js.
  vpnFavoritos: [], // Los países con estrella, en el orden en que se les puso.
  vpnUltimo: '', // El último que se usó, para volver a encenderla con él.
  ventana: null,
  claudeManda: true,
  claudeVisto: false, // El usuario ya ha dicho que sí la primera vez que Claude ha querido entrar.
  listasSolas: true,
  versionesSolas: true,
  reinicio: 0, // Cuándo se ha pedido volver a abrir Ruster, para recuperar las pestañas: windows/restart.js.
  versiones: {}, // Lo lleva updates/updates.js: cuándo se miró, cuál hay y de cuál se ha avisado.
  sinCookies: true,
  rechazaGoogle: true, // Pulsa «Rechazar todo» en la página de cookies de Google y YouTube: inject/preload.js.
  alSalir: { historial: false, cookies: false, cache: false }, // Lo que se borra al cerrar: clear-data.js.
  conservan: [], // Las webs que al cerrar se quedan con sus cookies.
  sinLimpiar: false, // Hay algo que borrar y aún no se ha hecho.
  filtradas: false, // Preguntar si una contraseña ha salido en una filtración: leaks.js.
  antifraude: true, // shield/phishing.js
  traducir: { ofrece: true, idiomas: {}, webs: {} }, // Cada idioma o web, «siempre» o «nunca»: language/translate.js.
  vozSubtitulos: '', // El último idioma de los subtítulos automáticos.
  bloqueaTerceros: false, // Vale desde que se vuelve a abrir: network/third-party.js.
  patrocinados: false,
  gestor: '',
  icono: '2',
  tema: 'sistema', // O «claro», u «oscuro».
  formaAbrir: 'normal', // La ventana que sale al abrir Ruster. O «incognito», o «tor».
  tipoInicio: 'avanzada', // La de columnas. O «tradicional»: el buscador y las últimas páginas.
  dormir: 120, // Minutos sin verla para dormir una pestaña: windows/sleep.js. 0, nunca.
  despiertas: [], // Las webs que no se duermen.
  ladoPestanas: 'arriba', // O «izquierda», en una columna.
  anchoPestanas: 220,
  lectura: null, // Letra, ancho y colores del modo lectura: reading/reader.js.
  leerLuego: [], // La lista de lectura: reading/list.js.
  voz: null, // La velocidad y la voz de leer en voz alta: windows/voice.js.
  pestanasContraidas: false,
  mayores: false,
  listaMayores: null,
  catsOcultas: [], // Las categorías del usuario que no salen hasta que se piden, además de las de mayores: las que ya tenía en la 0.9.0.
  websDeSerie: false, // Ya se han añadido a su lista las categorías de la 0.9.1.
  ordenMayores: 'categoria',
  defecto: 0,
  proxy: { modo: 'sistema' },
  descargas: [],
  torrents: [],
  extensiones: [], // Las lleva extensions.js: identificador, versión, si está encendida y si está fijada, en su orden.
  sinAnunciosMedios: true,
};

/// De golpe y solo para el usuario: si se va la luz a medias, queda lo de antes.
/// Se espera a que esté en el disco: sin eso, tras un corte de luz puede quedar el archivo nuevo, vacío. `rapido`: no se espera.
const escribir = (f, t, { rapido } = {}) => {
  const h = fs.openSync(f + '.tmp', 'w', 0o600);
  try {
    fs.writeFileSync(h, t);
    if (!rapido) fs.fsyncSync(h);
  } finally {
    fs.closeSync(h);
  }
  fs.renameSync(f + '.tmp', f);
};
/// Lo mismo sin parar a nadie: lo que se guarda solo, mientras se navega. Si entre tanto se escribe otro, vale ese.
let turno = 0;
function escribirLuego(f, t) {
  const mio = ++turno,
    tmp = `${f}.${mio}.tmp`,
    mal = e => {
      console.error(f, e.message);
      fs.rm(tmp, { force: true }, () => {});
    };
  const h = fs.openSync(tmp, 'w', 0o600);
  try {
    fs.writeFileSync(h, t);
  } catch (e) {
    fs.closeSync(h);
    return mal(e);
  }
  fs.fsync(h, e => {
    fs.closeSync(h);
    if (e) return mal(e);
    if (mio !== turno) return fs.rm(tmp, { force: true }, () => {});
    try {
      fs.renameSync(tmp, f);
    } catch (e) {
      mal(e);
    }
  });
}
const leer = f => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      console.error(f, e.message);
      try {
        fs.renameSync(f, f + '.roto');
      } catch {}
    }
    return null;
  }
};
let d, reloj;
/// La primera vez, trae lo que hubiera en el Ruster anterior (el de WebKit).
function anterior() {
  if (process.platform !== 'linux' || carpeta().includes('aplicaciones') || require('../profiles/profiles').actual())
    return {};
  try {
    const a = JSON.parse(fs.readFileSync(path.join(app.getPath('home'), '.local/share/ruster/datos.json'), 'utf8')),
      s = l => (l || []).map(x => ({ url: x.url, titulo: x.titulo || x.url }));
    return {
      favoritos: s(a.favoritos),
      historial: (a.historial || [])
        .map(x => ({ url: x.url, titulo: x.titulo || x.url, t: (x.t || 0) * 1000 }))
        .sort((x, y) => x.t - y.t),
      sesion: (a.sesion || []).map(url => ({ url, titulo: '' })),
      barra: a.barra_favoritos ?? true,
      buscador: BUSCADORES[a.buscador] ? a.buscador : 'Google',
      restaurar: !!a.reabrir_solas,
      inicio: a.inicio || '',
      carpeta: a.carpeta_descargas || '',
      preguntar: !!a.preguntar_destino,
      sinEscudo: a.sin_escudo || [],
      conEscudo: a.con_escudo || [],
    };
  } catch {
    return {};
  }
}
/// El tema se elegía en la página de inicio y solo para ella: el que hubiera pasa a ser el de todo Ruster.
function temaDelInicio(g) {
  if (!g?.vistaInicio?.tema) return false;
  const { tema, ...vista } = g.vistaInicio;
  g.vistaInicio = vista;
  if (!g.tema && ['claro', 'oscuro'].includes(tema)) g.tema = tema;
  return true;
}
/// La sesión era una lista de pestañas sin ventanas: pasa a ser una sola. Lo que no se entienda se deja fuera, sin perder lo demás.
function ventanasDe(l) {
  if (!Array.isArray(l)) return [];
  const vale = p => p && typeof p.url === 'string' && !!origen(p.url),
    sueltas = l.filter(vale);
  if (sueltas.length) return [{ actual: 0, grupos: [], pestanas: sueltas }];
  return l
    .filter(v => Array.isArray(v?.pestanas))
    .map(v => {
      const actual = v.pestanas[v.actual],
        pestanas = v.pestanas.filter(vale),
        grupos = (Array.isArray(v.grupos) ? v.grupos : []).filter(g => g?.id);
      return { ...v, grupos, pestanas, actual: Math.max(0, pestanas.indexOf(actual)) };
    })
    .filter(v => v.pestanas.length);
}
const datos = () => {
  if (!d) {
    const g = leer(path.join(carpeta(), 'datos.json')),
      pasado = temaDelInicio(g);
    d = { ...PORDEFECTO, ...(g || anterior()) };
    d.sesion = ventanasDe(d.sesion);
    if (!Array.isArray(d.propios)) d.propios = M.DE_SERIE;
    const categorias = convierte(d.listaMayores),
      nuevas = anadeDeSerie();
    if (olvidaReservadas() || pasado || categorias || nuevas || !g) guardar();
  }
  return d;
};
const archivo = () => path.join(carpeta(), 'datos.json');
const ya = () => {
  clearTimeout(reloj);
  reloj = null;
  turno++; // Lo que se esté escribiendo aparte ya no vale.
  if (d)
    try {
      escribir(archivo(), JSON.stringify(d));
    } catch (e) {
      console.error(e);
    }
};
let cambios = 0;
const guardar = () => {
  cambios++;
  reloj ||= setTimeout(() => {
    reloj = null;
    try {
      escribirLuego(archivo(), JSON.stringify(d));
    } catch (e) {
      console.error(e);
    }
  }, 800);
};

const origen = u => {
  try {
    const x = new URL(u);
    return /^https?:$/.test(x.protocol) ? x.origin : '';
  } catch {
    return '';
  }
};
const huesped = u => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/// Las de «Ajustes por web»: la lista de Ruster o la que haya dejado el usuario. Cada una dice si se abre normal, de incógnito o con Tor.
/// De serie, de incógnito solo las de mayores.
let deSerie;
const mayores = () => datos().listaMayores || lasDeSerie();
const lasDeSerie = () => {
  const lee = n => Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, n), 'utf8')));
  return (deSerie ||= [
    ...lee('adult-sites.json').flatMap(([k, v]) => v.map(x => ({ url: x.url, modo: 'incognito', cat: '@' + k }))),
    ...lee('sites.json').flatMap(([k, v]) => v.map(url => ({ url, modo: 'normal', cat: '@' + k }))),
  ]);
};
/// ¿Es de una categoría que no se enseña hasta que se pide?
const oculta = x => DE_MAYORES.includes(x.cat) || datos().catsOcultas.includes(x.cat);
/// A quien ya tenía su lista se le añaden las categorías nuevas, una vez. Todo lo suyo sigue como estaba, también lo que estuviera oculto.
function anadeDeSerie() {
  if (d.websDeSerie) return false;
  d.websDeSerie = true;
  if (!Array.isArray(d.listaMayores)) return true;
  d.catsOcultas = [...new Set(d.listaMayores.map(x => x.cat).filter(k => k && !DE_MAYORES.includes(k)))];
  const suyas = d.listaMayores;
  d.listaMayores = [...suyas, ...lasDeSerie().filter(x => x.modo === 'normal' && !deLista(x.url))];
  return true;
}
/// ¿Está en esa lista? Vale con otro www, idioma o móvil delante y con sus subdominios. Si en la lista lleva ruta, solo cuenta de ahí para dentro.
let reglas, deCual;
function deLista(url) {
  const l = mayores();
  if (deCual !== l) {
    deCual = l;
    reglas = l
      .map(x => {
        const u = new URL(x.url);
        return {
          h: u.hostname.replace(/^(www|m|[a-z]{2})\.(?=[^.]+\.)/, ''),
          r: (u.pathname + u.search).replace(/\/$/, ''),
          x,
        };
      })
      .sort((a, b) => b.r.length - a.r.length || b.h.length - a.h.length);
  }
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const r = u.pathname + u.search;
  return (
    reglas.find(
      x =>
        (u.hostname === x.h || u.hostname.endsWith('.' + x.h)) &&
        (!x.r || r === x.r || (r.startsWith(x.r) && /[/?&]/.test(r[x.r.length]))),
    )?.x || null
  );
}
/// De las que se abren de incógnito o con Tor no se guarda nada, se abran donde se abran.
const reservada = url => {
  const x = deLista(url);
  return !!x && x.modo !== 'normal';
};
/// La de la lista, si hay que abrirla en otra clase de ventana. Las ocultas no desvían: dirían que están.
function desvia(url) {
  const x = deLista(url);
  return x && x.modo !== 'normal' && (datos().mayores === true || !oculta(x)) ? x : null;
}
/// Dónde va el artículo de una página de la lista de lectura. El nombre no dice cuál es.
const archivoLectura = url =>
  path.join(carpeta(), 'lecturas', createHash('sha256').update(url).digest('hex').slice(0, 40) + '.json');
/// De esas webs no se guarda nada: ni lo de ahora ni lo que hubiera de antes.
function olvidaReservadas() {
  let n = 0;
  const sin = l => {
    const r = l.filter(x => !reservada(x.url));
    n += l.length - r.length;
    return r;
  };
  d.historial = sin(d.historial);
  for (const x of d.leerLuego) if (reservada(x.url)) fs.rmSync(archivoLectura(x.url), { force: true });
  d.leerLuego = sin(d.leerLuego);
  d.sesion = ventanasDe(d.sesion.map(v => ({ ...v, pestanas: sin(v.pestanas) })));
  const l = d.sinceras.filter(h => !reservada(`https://${h}/`));
  n += d.sinceras.length - l.length;
  d.sinceras = l;
  const ap = d.aparatos.filter(x => !reservada(x.o));
  n += d.aparatos.length - ap.length;
  d.aparatos = ap;
  for (const h of Object.keys(d.sinHttps))
    if (reservada(`http://${h}/`)) {
      delete d.sinHttps[h];
      n++;
    }
  return n;
}

function visita(url, titulo) {
  if (!origen(url) || reservada(url)) return;
  const h = datos().historial,
    i = h.slice(-300).findIndex(x => x.url === url);
  let n = 1;
  if (i >= 0) {
    // Recargar o moverse dentro de la misma página no es otra visita.
    const otra = h.at(-1).url !== url,
      [x] = h.splice(Math.max(0, h.length - 300) + i, 1);
    n = (x.n || 1) + (otra ? 1 : 0);
  }
  h.push({ url, titulo: titulo || url, t: Date.now(), n });
  if (h.length > 10000) h.splice(0, h.length - 10000);
  guardar();
}
/// Lo buscado, si la dirección es la de resultados de uno de los buscadores.
const deBusqueda = url => M.deBusqueda(propios(), url)?.texto || '';
/// Los que ha puesto el usuario. La lista se cambia entera, nunca por dentro.
const propios = () => datos().propios;
/// «w gato», si «w» es el atajo de uno.
const conAtajo = t => M.conAtajo(propios(), t);
/// Añade uno o cambia el que se llamaba `antes`. Devuelve qué está mal, o nada.
function ponBuscador(x) {
  const d = datos(),
    { mal, bueno } = M.revisa(d.propios, x);
  if (mal) return mal;
  const i = d.propios.findIndex(y => y.nombre === x.antes);
  d.propios = i < 0 ? [...d.propios, bueno] : d.propios.map((y, j) => (j === i ? bueno : y));
  if (i >= 0 && d.buscador === x.antes) d.buscador = bueno.nombre;
  guardar();
  return '';
}
function quitaBuscador(nombre) {
  const d = datos();
  d.propios = d.propios.filter(x => x.nombre !== nombre);
  if (d.buscador === nombre) d.buscador = 'Google';
  guardar();
}
/// Las últimas `n` webs distintas del historial.
function ultimasWebs(n) {
  const s = new Set(),
    h = datos().historial;
  for (let i = h.length - 1; i >= 0 && s.size < n; i--) s.add(huesped(h[i].url));
  return s;
}
/// Las páginas que se ofrecen mientras se escribe, primero las que empiezan igual. Las de resultados no: van aparte.
function sugerencias(t) {
  const q = t.trim().toLowerCase(),
    v = new Map();
  if (!q) return [];
  const trozos = q.split(/\s+/);
  const mira = (x, peso, guardada) => {
    const u = x.url.toLowerCase(),
      c = (x.titulo + ' ' + u).toLowerCase();
    if (!trozos.every(p => c.includes(p))) return;
    const k = x.url,
      y = v.get(k) || { url: x.url, titulo: x.titulo, n: 0, guardada };
    y.n +=
      peso + (u.replace(/^https?:\/\/(www\.)?/, '').startsWith(q) ? 20 : 0) + (new URL(x.url).pathname === '/' ? 3 : 0);
    v.set(k, y);
  };
  for (const x of require('./columns').guardadas()) mira(x, 15, true); // Aquí dentro: columns.js necesita este archivo.
  for (const x of datos().historial.slice(-4000)) if (!deBusqueda(x.url)) mira(x, 1, false);
  return [...v.values()].sort((a, b) => b.n - a.n).slice(0, 6);
}
/// Con Tor se busca siempre en DuckDuckGo, como hace el navegador de Tor, y en su dirección .onion: así la búsqueda no sale de la red Tor.
const BUSCA_TOR = 'https://duckduckgogg42xjoc72x3sjasowoarfbgcmvfimaftt6twagswzczad.onion/?q=';
/// ¿Es una dirección, o se buscará?
const esDireccion = t => /^magnet:/i.test(t.trim()) || (!conAtajo(t) && direccion(t) !== busca(t.trim()));
/// De lo escrito en la barra a una dirección; si no lo es, se busca.
function direccion(t, tor) {
  t = t.trim();
  if (!t) return '';
  if (/^(https?|ruster|file|view-source|about|data|blob):/i.test(t)) {
    try {
      return new URL(t).href;
    } catch {}
  }
  if (!/\s/.test(t)) {
    if (/^(localhost|\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:]+\])(:\d+)?([/?#].*)?$/i.test(t)) return 'http://' + t;
    if (/^[^/?#@:]+\.[^/?#@:.\d][^/?#@:.]+\.?(:\d+)?([/?#].*)?$/u.test(t)) {
      try {
        return new URL('https://' + t).href;
      } catch {}
    }
  }
  const x = conAtajo(t);
  return x ? M.llena(x.b, x.texto) : busca(t, tor);
}

const claves = {
  /// En Linux sin llavero, Electron «cifra» con una clave conocida: mejor no guardar nada.
  posible: () =>
    safeStorage.isEncryptionAvailable() &&
    !(process.platform === 'linux' && ['basic_text', 'unknown'].includes(safeStorage.getSelectedStorageBackend())),
  f: () => path.join(carpeta(), 'claves.json'),
  todas() {
    return (this.l ||= leer(this.f()) || []);
  },
  de(o) {
    return this.todas().filter(x => x.o === o);
  },
  abre(x) {
    try {
      return safeStorage.decryptString(Buffer.from(x.p, 'base64'));
    } catch {
      return '';
    }
  },
  pide(o, u) {
    const l = this.de(o),
      x = (u ? l.filter(y => y.u === u) : l).at(-1);
    const p = x && this.abre(x);
    return p ? { u: x.u, p } : null;
  },
  nueva(o, u, p) {
    return !this.de(o).some(x => x.u === u && this.abre(x) === p);
  },
  /// La de esa cuenta y ninguna otra, también si no tiene usuario.
  una(o, u) {
    return this.de(o).find(x => x.u === u);
  },
  /// La edita entera y de una vez: si cambia la web o el usuario, no queda otra copia con lo de antes.
  cambia(de, { o, u, p }) {
    const nueva = { o, u, p: safeStorage.encryptString(p).toString('base64') };
    this.l = [...this.todas().filter(x => (x.o !== de.o || x.u !== de.u) && (x.o !== o || x.u !== u)), nueva];
    escribir(this.f(), JSON.stringify(this.l));
  },
  guarda(o, u, p) {
    this.quita(o, u);
    this.todas().push({ o, u, p: safeStorage.encryptString(p).toString('base64') });
    escribir(this.f(), JSON.stringify(this.l));
  },
  quita(o, u) {
    this.l = this.todas().filter(x => x.o !== o || x.u !== u);
    escribir(this.f(), JSON.stringify(this.l));
  },
};
/// En el que esté elegido o, con `en`, en uno propio.
const busca = (t, tor, en) => {
  const n = en || datos().buscador,
    b = (en || !tor) && propios().find(x => x.nombre === n);
  if (b) return M.llena(b, t);
  return (tor ? BUSCA_TOR : BUSCADORES[n] || BUSCADORES.Google) + encodeURIComponent(t);
};
const nombresBuscadores = () => [...Object.keys(BUSCADORES), ...propios().map(x => x.nombre)];
module.exports = {
  busca,
  datos,
  guardar,
  /// Cuántas veces se ha cambiado algo: para saber si hay novedades sin mirarlo todo.
  cambios: () => cambios,
  ya,
  origen,
  huesped,
  visita,
  mayores,
  deSerie: lasDeSerie,
  deLista,
  desvia,
  oculta,
  ventanasDe,
  reservada,
  archivoLectura,
  olvidaReservadas,
  sugerencias,
  deBusqueda,
  propios,
  conAtajo,
  ponBuscador,
  quitaBuscador,
  nombresBuscadores,
  ultimasWebs,
  direccion,
  esDireccion,
  claves,
  escribir,
  BUSCADORES,
  PORDEFECTO,
  leer,
  carpeta,
  crea,
};
