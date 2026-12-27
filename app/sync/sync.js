'use strict';
// Sincronizar entre equipos sin servidor: cada uno deja en una carpeta común un archivo cifrado con lo suyo y junta el de los demás.
// Nadie escribe en el archivo de otro. El formato y las reglas, en docs/sincronizar.md.
const { app, safeStorage } = require('electron'),
  crypto = require('crypto'),
  fs = require('fs'),
  os = require('os'),
  path = require('path'),
  zlib = require('zlib');
const C = require('./content'),
  D = require('../storage/data'),
  M = require('./merge'),
  X = require('./crypto');

const DENTRO = 'Ruster sincronizado',
  ARCHIVO = /^([0-9a-f]{16})\.rus$/,
  EQUIPOS = 50,
  /// Tras un cambio se espera un poco, por si vienen más, y la carpeta se mira cada tanto.
  TRAS_CAMBIO = 5000,
  CADA = 30000,
  /// Si solo cambia el historial, que cambia siempre, no hace falta subirlo a cada página.
  HISTORIAL = 300000;
const suyo = n => path.join(D.carpeta(), n),
  CONF = () => suyo('sincronizar.json'),
  ESTADO = () => suyo('sincronizar-estado.json'),
  copias = { antes: () => suyo('sincronizar-antes.json'), borrado: () => suyo('sincronizar-borrado.json') };

let conf, // Lo de este equipo: carpeta, identificador, nombre y el secreto, cifrado con el llavero.
  estado = new Map(),
  visto = new Map(), // Lo que había aquí al acabar la última ronda.
  leidos = new Map(), // De cada archivo, cómo estaba al leerlo.
  claves = new Map(),
  avisos = [], // Los de la última ronda acabada.
  porDecir = [], // Los de la que va.
  pendiente = false, // Hay algo que los demás aún no tienen.
  soloVisitas = false,
  escrito = 0,
  mirado = -1,
  va = null,
  primera = true, // Aún no se ha guardado lo visto desde que se abrió.
  reloj;
let ajuste = () => {},
  alJuntar = () => {};

const posible = () => D.claves.posible(),
  activo = () => !!conf?.secreto,
  carpeta = () => path.join(conf.carpeta, DENTRO),
  archivo = (id = conf.id) => path.join(carpeta(), id + '.rus'),
  secreto = () => Buffer.from(safeStorage.decryptString(Buffer.from(conf.secreto, 'base64')), 'base64'),
  guardaSecreto = s => safeStorage.encryptString(s.toString('base64')).toString('base64'),
  grupo = () => Buffer.from(safeStorage.decryptString(Buffer.from(conf.grupo, 'base64')), 'base64');
async function clave(sec, sal) {
  const k = crypto.createHash('sha256').update(sec).update(sal).digest('hex');
  if (!claves.has(k)) claves.set(k, await X.clave(sec, sal));
  return claves.get(k);
}
const guardaConf = () => D.escribir(CONF(), JSON.stringify(conf));
/// Primero los datos y luego lo visto. La misma marca en los dos: si un día no casan (se perdieron los datos, se devolvió una copia),
/// lo que falte aquí no se toma por borrado.
function guarda() {
  const marca = crypto.randomUUID();
  D.datos().sincronizado = marca;
  D.ya();
  D.escribir(ESTADO(), JSON.stringify({ marca, pendiente, estado: M.saca(estado), visto: [...visto] }));
}
function carga() {
  conf = fs.existsSync(CONF()) ? D.leer(CONF()) : null;
  estado = new Map();
  visto = new Map();
  leidos = new Map();
  avisos = [];
  pendiente = primera = true;
  if (!activo()) return;
  const x = D.leer(ESTADO());
  try {
    if (!x) return;
    estado = M.mete(x.estado);
    if (x.marca && x.marca === D.datos().sincronizado) {
      visto = new Map(x.visto);
      pendiente = x.pendiente !== false;
    }
  } catch (e) {
    console.error('Sincronizar:', e.message);
    estado = new Map();
    visto = new Map();
  }
}
const conHistorial = () => !!conf.historial && !D.datos().alSalir?.historial;

// --- leer y escribir en la carpeta ---
/// Lo que trae un archivo. `mal`: por qué no se ha podido leer.
async function lee(id, sec, dir = carpeta()) {
  const f = path.join(dir, id + '.rus');
  let b;
  try {
    if ((await fs.promises.stat(f)).size > X.TOPE) return { mal: 'malo' };
    b = await fs.promises.readFile(f);
  } catch {
    return { mal: 'malo' };
  }
  const es = X.mira(b);
  if (es !== 'bien') return { mal: es };
  let dato;
  try {
    dato = X.abre(await clave(sec, X.salDe(b)), id, b);
  } catch {
    // O la frase es otra, o el archivo está tocado: desde fuera no se distinguen.
    return { mal: 'cerrado', sal: X.salDe(b).toString('hex') };
  }
  try {
    const x = JSON.parse(zlib.gunzipSync(dato, { maxOutputLength: 8 * X.TOPE }).toString());
    return {
      id,
      nombre: String(x.nombre || '').slice(0, 60),
      n: Number.isSafeInteger(x.n) ? x.n : 0,
      t: Number.isFinite(x.t) ? x.t : 0,
      testigo: String(x.testigo),
      grupo: Buffer.from(String(x.grupo), 'base64'),
      sal: X.salDe(b).toString('hex'),
      estado: M.mete(x.estado),
    };
  } catch (e) {
    console.error('Sincronizar:', e.message);
    return { mal: 'malo' };
  }
}
const equiposEn = async dir => {
  const l = (await fs.promises.readdir(dir)).map(n => ARCHIVO.exec(n)?.[1]).filter(Boolean);
  return l.sort().slice(0, EQUIPOS);
};
/// De golpe: un equipo que lo lea a medias no puede ver medio archivo. El temporal no se llama como los de verdad.
function escribe(cl) {
  conf.n++;
  conf.testigo = crypto.randomUUID();
  const sal = Buffer.from(conf.sal, 'hex'),
    dato = zlib.gzipSync(
      JSON.stringify({
        nombre: conf.nombre,
        n: conf.n,
        t: Date.now(),
        testigo: conf.testigo,
        grupo: grupo().toString('base64'),
        estado: M.saca(estado),
      }),
    ),
    b = X.cierra(cl, sal, conf.id, dato);
  if (b.length > X.TOPE) return pon('grande');
  // El testigo, antes: si se corta aquí, el archivo que quede no parecerá de otro.
  conf.anterior = [conf.testigo, ...(conf.anterior || [])].slice(0, 5);
  guardaConf();
  const f = archivo(),
    tmp = path.join(carpeta(), `.${conf.id}.${process.pid}.tmp`);
  try {
    fs.writeFileSync(tmp, b, { mode: 0o600 });
    fs.renameSync(tmp, f);
  } catch (e) {
    fs.rmSync(tmp, { force: true });
    throw e;
  }
  const s = fs.statSync(f);
  leidos.set(conf.id, { marca: marcaDe(s) });
  pendiente = false;
  escrito = Date.now();
}
const marcaDe = s => `${s.size} ${s.mtimeMs} ${s.ino}`,
  pon = (que, quien) => porDecir.push({ que, ...(quien ? { quien } : {}) });

// --- una ronda ---
/// Lo que ha cambiado aquí desde la última vez pasa al estado.
function apuntaLoMio(huerfanas) {
  const g = grupo(),
    historial = conHistorial(),
    hay = C.exporta(g, { historial });
  C.poda(estado, historial);
  for (const [k, c] of huerfanas || []) visto.set(k, c);
  const tipos = M.apunta(estado, hay, visto, Date.now(), conf.id);
  if (!tipos.size) return false;
  soloVisitas = (!pendiente || soloVisitas) && [...tipos].every(t => t === 'h');
  pendiente = true;
  return true;
}
/// Lo que hay ahora, con su sitio en cada lista. Lo que no esté en el estado se queda fuera: es nuevo.
function apuntaVisto() {
  const { cosas } = C.exporta(grupo(), { historial: conHistorial() });
  visto = new Map();
  for (const [k, c] of cosas) {
    const x = estado.get(k);
    if (M.viva(x)) visto.set(k, x.f.sitio ? { ...c, sitio: x.f.sitio[0] } : c);
  }
}
/// Todo seguido, sin soltar el hilo: mientras se junta, nadie puede cambiar nada.
function junta(llegan) {
  const mio = apuntaLoMio();
  let cambia = false;
  for (const x of llegan) {
    C.poda(x.estado, conHistorial());
    cambia = M.une(estado, x.estado) || cambia;
  }
  // Sin nada visto (los datos se perdieron o son de otro día), se pone lo que diga el estado aunque nadie traiga novedades.
  if (cambia || !visto.size) {
    cambia = true;
    const antes = C.copia(),
      habia = C.cuantas();
    const huerfanas = C.aplica(estado, { grupo: grupo(), historial: conHistorial(), ajuste });
    const quitadas = habia - C.cuantas();
    // Muchas de golpe pueden ser un error en otro equipo: se guarda lo de antes.
    if (quitadas > 20 && quitadas > habia * 0.3) D.escribir(copias.borrado(), antes);
    apuntaVisto();
    apuntaLoMio(huerfanas);
    alJuntar();
    pendiente = true; // Lo de los demás también se guarda en el nuestro, por si aquel equipo desaparece.
  }
  apuntaVisto();
  if (cambia || mio || primera) guarda();
  primera = false;
  mirado = D.cambios();
  return cambia;
}
async function ronda(ya) {
  const sec = secreto();
  porDecir = [];
  // Si la carpeta no está (un disco sin montar), no se crea: se seguiría escribiendo en un sitio que nadie mira.
  if (!fs.existsSync(carpeta())) {
    junta([]);
    return pon('falta');
  }
  const ids = await equiposEn(carpeta()),
    llegan = [];
  let copiado = false,
    noToques = false;
  for (const id of ids) {
    let s;
    try {
      s = marcaDe(await fs.promises.stat(archivo(id)));
    } catch {
      continue;
    }
    const antes = leidos.get(id);
    if (antes?.marca === s) {
      if (antes.aviso) porDecir.push(antes.aviso);
      continue;
    }
    const x = await lee(id, sec),
      e = (conf.equipos ||= {})[id];
    if (x.mal && id === conf.id) {
      // El nuestro se vuelve a escribir, salvo que lo haya hecho un Ruster más nuevo.
      if (x.mal === 'nuevo') {
        noToques = true;
        porDecir.push({ que: 'nuevo', quien: '', id });
      } else pendiente = true;
      continue;
    }
    if (x.mal) {
      // Si con esa misma sal ya se pudo abrir, la frase es la buena: lo que está mal es el archivo.
      const que = x.mal === 'cerrado' ? (e?.sal === x.sal ? 'malo' : 'frase') : x.mal;
      // Un archivo a medio copiar se arregla solo: se vuelve a mirar en la próxima ronda.
      const aviso = { que, quien: e?.nombre || '', id };
      if (que !== 'malo') leidos.set(id, { marca: s, aviso });
      porDecir.push(aviso);
      if (!e) conf.equipos[id] = { nombre: '', t: 0, n: 0 };
      continue;
    }
    if (!x.grupo.equals(grupo())) {
      const aviso = { que: 'grupo', quien: x.nombre, id };
      leidos.set(id, { marca: s, aviso });
      porDecir.push(aviso);
      continue;
    }
    if (id === conf.id) {
      leidos.set(id, { marca: s });
      if ((conf.anterior || []).includes(x.testigo)) {
        if (x.testigo !== conf.testigo) pendiente = true;
        continue;
      }
      // Otro Ruster con nuestro identificador: la carpeta de datos se copió entera a otro equipo.
      copiado = true;
      llegan.push(x);
      continue;
    }
    // Uno más viejo que el que ya se vio no puede deshacer nada, pero hay que saberlo.
    const aviso = e && x.n < e.n ? { que: 'viejo', quien: x.nombre, id } : undefined;
    if (aviso) porDecir.push(aviso);
    conf.equipos[id] = { nombre: x.nombre, t: x.t, n: Math.max(x.n, e?.n || 0), sal: x.sal };
    leidos.set(id, { marca: s, aviso });
    llegan.push(x);
  }
  for (const id of Object.keys(conf.equipos || {}))
    if (!ids.includes(id)) {
      delete conf.equipos[id];
      leidos.delete(id);
    }
  if (!activo()) return; // Se ha apagado mientras se leía.
  if (copiado) {
    conf.id = crypto.randomBytes(8).toString('hex');
    conf.sal = X.nuevaSal().toString('hex');
    conf.anterior = [];
    pendiente = true;
  }
  const cl = await clave(sec, Buffer.from(conf.sal, 'hex'));
  if (!activo()) return;
  const cambia = junta(llegan);
  if (!fs.existsSync(archivo())) pendiente = true;
  if (pendiente && !noToques && (ya || cambia || !soloVisitas || Date.now() - escrito > HISTORIAL)) {
    escribe(cl);
    soloVisitas = false;
    guarda();
    mirado = D.cambios();
  }
  conf.ultima = Date.now();
  guardaConf();
}
/// De una en una. Con `ya`, también lo que se estaba dejando para luego.
async function sincroniza(ya) {
  if (!activo()) return;
  while (va) {
    await va;
    if (!ya) return;
  }
  if (!activo()) return;
  va = ronda(ya)
    .catch(e => {
      console.error('Sincronizar:', e.message);
      pon(['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? 'permiso' : e.code === 'ENOSPC' ? 'lleno' : 'fallo');
    })
    .finally(() => {
      va = null;
      avisos = porDecir;
    });
  await va;
}
let ultimoCambio = 0,
  contados = -1,
  vuelta = 0;
function late() {
  if (!activo()) return;
  const n = D.cambios();
  if (n !== contados) {
    contados = n;
    ultimoCambio = Date.now();
  }
  const cambiado = n !== mirado && Date.now() - ultimoCambio >= TRAS_CAMBIO;
  if (Date.now() - vuelta < (cambiado ? TRAS_CAMBIO : CADA)) return;
  vuelta = Date.now();
  sincroniza();
}
function pulsa() {
  clearInterval(reloj);
  if (activo()) reloj = setInterval(late, 1000);
  reloj?.unref?.();
}
function inicia(x) {
  ({ ajuste, alJuntar } = { ajuste, alJuntar, ...x });
  carga();
  pulsa();
  app.on('before-quit', alSalir);
}
/// Lo último que se haya tocado, antes de cerrar. Solo si la carpeta iba bien: una de red caída dejaría Ruster colgado.
function alSalir() {
  if (!activo() || va || avisos.some(a => ['falta', 'permiso', 'fallo'].includes(a.que))) return;
  const cl = claves.get(
    crypto.createHash('sha256').update(secreto()).update(Buffer.from(conf.sal, 'hex')).digest('hex'),
  );
  if (!cl) return; // No ha dado tiempo ni a la primera ronda.
  try {
    junta([]);
    if (pendiente && fs.existsSync(carpeta())) {
      escribe(cl);
      guarda();
    }
  } catch (e) {
    console.error('Sincronizar al cerrar:', e.message);
  }
}

// --- activarlo, unirse y dejarlo ---
const nombreDeEquipo = () =>
  os
    .hostname()
    .replace(/\.(local|lan|home)$/i, '')
    .slice(0, 60) || 'Este equipo';
function empieza(dir, sec, gr) {
  D.escribir(copias.antes(), C.copia());
  fs.rmSync(copias.borrado(), { force: true });
  conf = {
    carpeta: dir,
    id: crypto.randomBytes(8).toString('hex'),
    sal: X.nuevaSal().toString('hex'),
    nombre: nombreDeEquipo(),
    secreto: guardaSecreto(sec),
    grupo: guardaSecreto(gr),
    historial: false,
    n: 0,
    equipos: {},
  };
  fs.rmSync(ESTADO(), { force: true });
  guardaConf();
  carga();
}
/// Quien elija la propia carpeta de dentro quiere decir la de fuera.
const deFuera = dir => (path.basename(dir) === DENTRO ? path.dirname(dir) : dir);
const usada = async dir => {
  try {
    return (await equiposEn(path.join(dir, DENTRO))).length > 0;
  } catch {
    return false;
  }
};
/// El primero. Devuelve qué está mal, o nada.
async function activa(dir) {
  if (!posible()) return 'No hay llavero en este equipo, y la frase no se puede guardar sin él';
  if (activo()) return 'Ya está activado';
  dir = deFuera(dir);
  if (await usada(dir)) return 'En esa carpeta ya se sincroniza otro equipo. Únete a él con su frase, o elige otra';
  try {
    fs.mkdirSync(path.join(dir, DENTRO), { recursive: true, mode: 0o700 });
    fs.accessSync(path.join(dir, DENTRO), fs.constants.W_OK);
  } catch {
    return 'En esa carpeta no se puede escribir';
  }
  empieza(dir, X.nuevoSecreto(), crypto.randomBytes(32));
  await sincroniza(true);
  pulsa();
  return '';
}
/// Los archivos de `dir` que se abren con esa frase.
async function abiertos(dir, sec) {
  const l = [];
  for (const id of await equiposEn(path.join(dir, DENTRO))) {
    const x = await lee(id, sec, path.join(dir, DENTRO));
    if (!x.mal) l.push(x);
  }
  return l;
}
async function une(dir, frase) {
  if (!posible()) return 'No hay llavero en este equipo, y la frase no se puede guardar sin él';
  if (activo()) return 'Ya está activado';
  const sec = X.lee(frase);
  if (!sec) return 'Esa frase no está bien escrita: son ocho palabras';
  dir = deFuera(dir);
  if (!(await usada(dir))) return 'En esa carpeta no hay ningún equipo. Si está en la nube, espera a que se baje';
  const l = await abiertos(dir, sec);
  if (!l.length) return 'Esa frase no abre lo que hay en esa carpeta';
  // Lo de aquí se añade a lo que ya hay. Donde los dos digan algo distinto, manda lo que ya estaba.
  l.sort((a, b) => b.t - a.t);
  const suyos = l.filter(x => x.grupo.equals(l[0].grupo));
  empieza(dir, sec, l[0].grupo);
  for (const x of suyos) M.une(estado, x.estado);
  C.poda(estado, false);
  C.casaCarpetas(estado);
  apuntaLoMio();
  const huerfanas = C.aplica(estado, { grupo: grupo(), historial: false, ajuste });
  apuntaVisto();
  apuntaLoMio(huerfanas);
  apuntaVisto();
  guarda();
  alJuntar();
  await sincroniza(true);
  pulsa();
  return '';
}
/// Se deja de sincronizar aquí. Lo que ya está en este equipo se queda, y los demás siguen.
async function apaga() {
  if (!activo()) return;
  const f = archivo(),
    esta = fs.existsSync(carpeta());
  await va;
  conf = null;
  clearInterval(reloj);
  for (const g of [CONF(), ESTADO()]) fs.rmSync(g, { force: true });
  delete D.datos().sincronizado;
  D.guardar();
  if (esta) fs.rmSync(f, { force: true });
  carga();
}
/// `antes`: como estaba al activarlo, y se deja de sincronizar. `borrado`: lo que otro equipo quitó de golpe, y vuelve para todos.
async function vuelve(cual) {
  const t = fs.readFileSync(copias[cual](), 'utf8');
  if (cual === 'antes') await apaga();
  C.restaura(t, ajuste);
  fs.rmSync(copias[cual](), { force: true });
  await sincroniza(true);
}
/// Con la frase nueva se vuelve a cifrar solo lo de este equipo: los demás tienen que escribirla.
async function cambiaFrase() {
  await sincroniza(true); // Lo que tengan los demás, antes de dejar de poder leerlo.
  const s = X.nuevoSecreto();
  conf.secreto = guardaSecreto(s);
  conf.sal = X.nuevaSal().toString('hex');
  otraVez();
  await sincroniza(true);
  return X.escribe(s);
}
/// La que se ha puesto en otro equipo.
async function ponFrase(frase) {
  const sec = X.lee(frase);
  if (!sec) return 'Esa frase no está bien escrita: son ocho palabras';
  await va;
  const l = (await abiertos(conf.carpeta, sec)).filter(x => x.id !== conf.id);
  if (!l.some(x => x.grupo.equals(grupo()))) return 'Esa frase no abre lo de ningún otro equipo';
  conf.secreto = guardaSecreto(sec);
  conf.sal = X.nuevaSal().toString('hex');
  otraVez();
  await sincroniza(true);
  return '';
}
function otraVez() {
  leidos.clear();
  pendiente = true;
  soloVisitas = false;
  guardaConf();
}
/// Quita su archivo. Lo que ese equipo ya tenía sigue en él.
async function quitaEquipo(id) {
  if (!ARCHIVO.test(id + '.rus') || id === conf.id) return;
  await sincroniza(true);
  fs.rmSync(archivo(id), { force: true });
  await sincroniza();
}
function ponNombre(n) {
  n = String(n).replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!n || n === conf.nombre) return;
  conf.nombre = n;
  otraVez();
  return sincroniza(true);
}
function ponHistorial(si) {
  conf.historial = !!si;
  otraVez();
  return sincroniza(true);
}
const cuando = f => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8')).t;
  } catch {
    return 0;
  }
};
function ficha() {
  if (!activo()) return { activo: false, posible: posible(), antes: cuando(copias.antes()) };
  return {
    activo: true,
    carpeta: carpeta(),
    nombre: conf.nombre,
    historial: !!conf.historial,
    borraHistorial: !!D.datos().alSalir?.historial,
    ultima: conf.ultima || 0,
    va: !!va,
    avisos,
    antes: cuando(copias.antes()),
    borrado: cuando(copias.borrado()),
    equipos: Object.entries(conf.equipos || {})
      .filter(([id]) => id !== conf.id)
      .map(([id, { nombre, t }]) => ({ id, nombre, t })),
  };
}
module.exports = {
  inicia,
  activo,
  posible,
  sincroniza,
  activa,
  une,
  apaga,
  vuelve,
  cambiaFrase,
  ponFrase,
  frase: () => X.escribe(secreto()),
  quitaEquipo,
  ponNombre,
  ponHistorial,
  ficha,
  alSalir,
};
