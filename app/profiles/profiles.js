'use strict';
// Los perfiles. Cada uno es una carpeta de datos y un proceso aparte: así nada de uno puede acabar en otro.
// El principal es la carpeta de siempre y no se mueve de ahí. Los demás van en `perfiles/ID`, con la lista de todos en `perfiles/lista.json`.
// main.js llama a `elige` antes de que nadie lea la carpeta de datos.
const { app } = require('electron'),
  crypto = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  { spawn } = require('child_process'),
  { t } = require('../i18n'),
  candados = require('./locks');
/// Cómo se nombra al principal en `--perfil=` y en Ajustes.
const PRINCIPAL = 'principal',
  /// Al azar, y no sacado del nombre: con esto no se puede escribir una ruta.
  ID = /^[0-9a-f]{12}$/,
  TOPE = 20,
  COLORES = ['#7b93db', '#e3a27a', '#dc8fa3', '#82b596', '#a993d6', '#72b3bd', '#cfb36c', '#c98cc0', '#93a1b5'];
let base = '',
  actual = ''; // Vacío: el principal.
/// La carpeta del principal. Lo que comparten todos (Tor, listas, versiones nuevas) también está ahí.
const raiz = () => base || app.getPath('userData'),
  carpeta = id => (id ? path.join(raiz(), 'perfiles', id) : raiz()),
  archivo = () => path.join(raiz(), 'perfiles', 'lista.json');
const texto = (t, n) =>
    String(t ?? '')
      .replace(/[\s\x00-\x1f\x7f]+/g, ' ')
      .trim()
      .slice(0, n),
  /// Una letra o un emoji, entero aunque ocupe varios códigos.
  signo = t => [...new Intl.Segmenter().segment(texto(t, 40))][0]?.segment || '';
const ficha = (x, de) => ({
  nombre: texto(x?.nombre, 40) || de,
  color: COLORES.includes(x?.color) ? x.color : COLORES[8],
  icono: signo(x?.icono),
});
const VACIA = () => ({ perfiles: [], principal: ficha(null, ''), ultimo: '', enlaces: '', reabrir: null });
/// Si la lista se ha perdido o no se entiende, se rehace con las carpetas que haya: un perfil no se pierde por eso.
function rehace() {
  const l = VACIA();
  try {
    for (const e of fs.readdirSync(path.join(raiz(), 'perfiles'), { withFileTypes: true }))
      if (e.isDirectory() && ID.test(e.name))
        l.perfiles.push({ id: e.name, ...ficha(null, t('perfiles.numero', { n: l.perfiles.length + 1 })) });
  } catch {}
  return l;
}
function lee() {
  let x;
  try {
    x = JSON.parse(fs.readFileSync(archivo(), 'utf8'));
  } catch {
    return rehace();
  }
  if (!Array.isArray(x?.perfiles)) return rehace();
  const vistos = new Set(),
    perfiles = x.perfiles
      .filter(p => ID.test(p?.id) && !vistos.has(p.id) && vistos.add(p.id))
      .map(p => ({ id: p.id, ...ficha(p, t('perfiles.perfil')) })),
    es = i => i === '' || vistos.has(i);
  return {
    perfiles,
    principal: ficha(x.principal, ''),
    ultimo: es(x.ultimo) ? x.ultimo : '',
    enlaces: x.enlaces === PRINCIPAL || vistos.has(x.enlaces) ? x.enlaces : '',
    reabrir:
      Array.isArray(x.reabrir?.ids) && Number.isFinite(x.reabrir.t)
        ? { t: x.reabrir.t, ids: [...new Set(x.reabrir.ids)].filter(es) }
        : null,
  };
}
/// Se vuelve a leer solo si otro proceso la ha cambiado: la barra pregunta cada vez que se pinta.
let sabido, deCuando;
function lista() {
  let t = 'no';
  try {
    const s = fs.statSync(archivo());
    t = `${s.mtimeMs} ${s.size} ${s.ino}`;
  } catch {}
  if (t !== deCuando || !sabido) {
    sabido = t === 'no' && !fs.existsSync(path.dirname(archivo())) ? VACIA() : lee();
    deCuando = t;
  }
  return sabido;
}
/// Lee, cambia y escribe con el candado puesto, y de golpe: dos procesos a la vez no se pisan.
function cambia(f) {
  fs.mkdirSync(path.dirname(archivo()), { recursive: true, mode: 0o700 });
  return candados.con(archivo() + '.candado', () => {
    const l = lee(),
      r = f(l),
      t = `${archivo()}.${process.pid}.tmp`;
    fs.writeFileSync(t, JSON.stringify(l), { mode: 0o600 });
    fs.renameSync(t, archivo());
    sabido = null;
    return r;
  });
}
const existe = id => id === '' || lista().perfiles.some(p => p.id === id),
  hay = () => lista().perfiles.length > 0,
  /// De como viene en `--perfil=` o de Ajustes a como se usa aquí. Nada, si no existe.
  deNombre = x => (x === PRINCIPAL ? '' : ID.test(x) && existe(x) ? x : null),
  /// Mientras no se le ponga otro nombre, el principal se llama así en el idioma de Ruster.
  elPrincipal = () => ({ ...lista().principal, nombre: lista().principal.nombre || t('perfiles.principal') }),
  datosDe = id => (id ? lista().perfiles.find(p => p.id === id) : elPrincipal()),
  letra = p => p.icono || signo(p.nombre).toUpperCase();
/// Todos, con el principal delante.
const todos = () =>
  [{ id: PRINCIPAL, ...elPrincipal() }, ...lista().perfiles].map(p => ({
    ...p,
    letra: letra(p),
    actual: (p.id === PRINCIPAL ? '' : p.id) === actual,
  }));
/// Este, para la barra y los títulos. Nada si solo está el principal: entonces no se nota que esto existe.
const este = () => {
  const p = hay() && datosDe(actual);
  return p ? { nombre: p.nombre, color: p.color, letra: letra(p) } : null;
};

// --- con cuál se abre ---
const esEnlace = x =>
  /^(https?|file|magnet):/i.test(x) ||
  (/\.(html?|pdf|svg|torrent)$/i.test(x) && !x.startsWith('-') && fs.existsSync(x));
/// El de los enlaces de otros programas: el que se haya elegido o el último que se usó.
const paraEnlaces = () => {
  const { enlaces, ultimo } = lista();
  return enlaces ? deNombre(enlaces) || '' : ultimo;
};
const HORA = 3600e3;
let porAbrir = [];
/// Después de instalar una versión nueva, Ruster se abre sin decir con qué perfil: vuelven los que estaban abiertos.
function deLaActualizacion() {
  if (!lista().reabrir) return null;
  const ids = cambia(l => {
    const r = l.reabrir;
    l.reabrir = null;
    return r && Date.now() - r.t < HORA ? r.ids : [];
  });
  porAbrir = ids.slice(1);
  return ids.length ? ids[0] : null;
}
/// Decide el perfil y cambia la carpeta de datos. Con uno que no existe no se abre nada: nunca el de otro.
function elige(argv = process.argv) {
  base = app.getPath('userData');
  const pedido = argv.find(a => a.startsWith('--perfil='))?.slice(9);
  let id = '';
  if (pedido !== undefined) {
    id = deNombre(pedido);
    if (id === null) {
      console.error('Ese perfil ya no existe');
      app.exit(1);
      process.exit(1);
    }
  } else if (hay() && !argv.some(a => a.startsWith('--app=')))
    id = argv.slice(1).some(esEnlace) ? paraEnlaces() : (deLaActualizacion() ?? '');
  actual = id;
  if (!id) return;
  fs.mkdirSync(carpeta(id), { recursive: true, mode: 0o700 });
  app.setPath('userData', carpeta(id));
  const suyo = nombreDeApp();
  if (process.platform === 'linux') app.setDesktopName?.(suyo + '.desktop');
  if (process.platform === 'win32') app.setAppUserModelId(suyo);
}
const nombreDeApp = (id = actual) => 'com.yuanxrodry.ruster' + (id ? '.perfil-' + id : '');
/// Al ponerse delante una de sus ventanas.
function usado() {
  if (!hay() || lista().ultimo === actual) return;
  try {
    cambia(l => (l.ultimo = actual));
  } catch (e) {
    console.error('Perfiles:', e.message);
  }
}

// --- abrirlos ---
/// Lo cambian las pruebas.
const mandos = { spawn };
/// Abre otro perfil, o le pasa a su proceso lo que tenga que abrir. `id` vacío: el principal.
function lanza(id, args = []) {
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.CHROME_DESKTOP; // Heredada, el motor se cae al arrancar.
  const datos = app.commandLine.hasSwitch('user-data-dir') ? [`--user-data-dir=${raiz()}`] : [];
  mandos
    .spawn(
      process.execPath,
      [...(app.isPackaged ? [] : [app.getAppPath()]), ...datos, `--perfil=${id || PRINCIPAL}`, ...args],
      { detached: true, stdio: 'ignore', env },
    )
    .on('error', e => console.error('Abrir el perfil:', e.message))
    .unref();
}
const abrePendientes = () => {
  for (const id of porAbrir.splice(0)) if (existe(id)) lanza(id);
};
/// Los que hay que volver a abrir cuando la versión nueva esté puesta. El primero es este.
const apuntaReabrir = ids => hay() && cambia(l => (l.reabrir = ids && { t: Date.now(), ids }));

// --- crearlos, cambiarlos y borrarlos ---
/// Widevine pesa y Chromium lo baja por perfil: el nuevo empieza con el que ya hay. Si no se puede copiar, lo bajará él.
function llevaWidevine(id) {
  try {
    const de = path.join(raiz(), 'WidevineCdm');
    if (fs.existsSync(de)) fs.cpSync(de, path.join(carpeta(id), 'WidevineCdm'), { recursive: true });
  } catch (e) {
    console.error('Widevine para el perfil nuevo:', e.message);
  }
}
/// Devuelve su identificador, o nada si no caben más o no tiene nombre.
function crea({ nombre, color, icono } = {}) {
  if (!texto(nombre, 40) || lista().perfiles.length >= TOPE) return '';
  const id = crypto.randomBytes(6).toString('hex');
  cambia(l => {
    const usados = [l.principal, ...l.perfiles].map(p => p.color),
      libre = COLORES.find(c => !usados.includes(c)) || COLORES[l.perfiles.length % COLORES.length];
    l.perfiles.push({ id, ...ficha({ nombre, icono, color: COLORES.includes(color) ? color : libre }) });
  });
  // La carpeta, después: sin lista todavía, se tomaría por un perfil perdido.
  fs.mkdirSync(carpeta(id), { recursive: true, mode: 0o700 });
  llevaWidevine(id);
  return id;
}
/// Solo lo que venga.
function viste(id, x) {
  return cambia(l => {
    const p = id ? l.perfiles.find(p => p.id === id) : l.principal;
    if (!p) return false;
    if (texto(x.nombre, 40)) p.nombre = texto(x.nombre, 40);
    if (COLORES.includes(x.color)) p.color = x.color;
    if (x.icono !== undefined) p.icono = signo(x.icono);
    return true;
  });
}
const ponEnlaces = x => cambia(l => (l.enlaces = x === '' || deNombre(x) !== null ? x : l.enlaces));
const BORRADO = /^borrado-[0-9a-f]{12}$/;
/// Con el perfil ya cerrado. Primero se aparta la carpeta: si se corta a medias, no queda uno a medio borrar en la lista.
function borra(id) {
  if (!ID.test(id) || id === actual) return false;
  const aparte = path.join(raiz(), 'perfiles', 'borrado-' + id);
  if (fs.existsSync(carpeta(id))) fs.renameSync(carpeta(id), aparte);
  cambia(l => {
    l.perfiles = l.perfiles.filter(p => p.id !== id);
    if (l.ultimo === id) l.ultimo = '';
    if (l.enlaces === id) l.enlaces = '';
  });
  fs.rmSync(aparte, { recursive: true, force: true, maxRetries: 5 });
  return true;
}
/// Lo que se quedara a medio borrar.
function limpia() {
  if (!hay() && !fs.existsSync(path.dirname(archivo()))) return;
  for (const n of fs.readdirSync(path.dirname(archivo())))
    if (BORRADO.test(n)) fs.rm(path.join(path.dirname(archivo()), n), { recursive: true, force: true }, () => {});
}
module.exports = {
  PRINCIPAL,
  COLORES,
  TOPE,
  mandos,
  raiz,
  carpeta,
  elige,
  actual: () => actual,
  hay,
  existe,
  deNombre,
  datosDe,
  todos,
  este,
  letra,
  nombreDeApp,
  usado,
  paraEnlaces,
  enlaces: () => lista().enlaces,
  ponEnlaces,
  lanza,
  abrePendientes,
  apuntaReabrir,
  crea,
  viste,
  borra,
  limpia,
};
