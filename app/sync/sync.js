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
  F = require('./folder'),
  D = require('../storage/data'),
  M = require('./merge'),
  X = require('./crypto');

const DENTRO = 'Ruster sincronizado',
  ARCHIVO = /^([0-9a-f]{16})\.rus$/,
  /// Los que se intentan abrir en una ronda sin conocerlos: cada uno cuesta un cálculo largo. Los demás, en la siguiente.
  DESCONOCIDOS = 20,
  NOMBRES = 2000,
  /// De los que ya no están se recuerda por dónde iban, para notar si vuelven con algo viejo.
  RECUERDA = 200,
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
  cola = Promise.resolve(),
  enCola = 0,
  va = null, // La ronda que está en marcha o esperando.
  raros = new Map(), // Los que no se pueden abrir y no se sabe de quién son.
  faltan = Infinity, // Desde qué hora se puede poner el historial que se ha dejado para luego.
  primera = true, // Aún no se ha guardado lo visto desde que se abrió.
  reloj;
let ajuste = () => {},
  alJuntar = () => {};

const posible = () => D.claves.posible(),
  activo = () => !!conf?.secreto,
  carpeta = () => path.join(conf.carpeta, DENTRO),
  archivo = (id = conf.id) => path.join(carpeta(), id + '.rus'),
  estaCarpeta = () => F.esta(carpeta()),
  secreto = () => Buffer.from(safeStorage.decryptString(Buffer.from(conf.secreto, 'base64')), 'base64'),
  guardaSecreto = s => safeStorage.encryptString(s.toString('base64')).toString('base64'),
  grupo = () => Buffer.from(safeStorage.decryptString(Buffer.from(conf.grupo, 'base64')), 'base64');
const nombreDeClave = (sec, sal) => crypto.createHash('sha256').update(sec).update(sal).digest('hex');
async function clave(sec, sal) {
  const k = nombreDeClave(sec, sal);
  if (!claves.has(k)) {
    if (claves.size > 100) claves.clear();
    claves.set(k, await X.clave(sec, sal));
  }
  return claves.get(k);
}
/// La de este equipo, con la sal de la que sale: van siempre juntas.
async function laMia() {
  const sal = Buffer.from(conf.sal, 'hex');
  return { sal, cl: await clave(secreto(), sal) };
}
/// Todo lo que toca la carpeta, el estado o la frase va en fila: nada se cuela a medias de otra cosa.
function fila(f) {
  enCola++;
  const p = cola.then(f);
  cola = p.catch(() => {}).finally(() => enCola--);
  return p;
}
/// La hora de la última ronda cambia siempre: perderla no importa, y no se espera al disco.
const guardaConf = rapido => D.escribir(CONF(), JSON.stringify(conf), { rapido });
/// Primero los datos y luego lo visto. La misma marca en los dos: si un día no casan (se perdieron los datos, se devolvió una copia),
/// lo que falte aquí no se toma por borrado.
function guarda() {
  const marca = crypto.randomUUID();
  D.datos().sincronizado = marca;
  D.ya();
  D.escribir(ESTADO(), JSON.stringify({ marca, pendiente, estado: M.saca(estado), visto: [...visto] }));
}
function vacia(c) {
  conf = c;
  estado = new Map();
  visto = new Map();
  leidos = new Map();
  raros = new Map();
  avisos = [];
  faltan = Infinity;
  pendiente = primera = true;
}
function carga() {
  vacia(fs.existsSync(CONF()) ? D.leer(CONF()) : null);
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
  let b;
  try {
    b = await F.lee(path.join(dir, id + '.rus'));
  } catch (e) {
    if (e.code === 'ETIMEDOUT') throw e;
    return { mal: 'malo', luego: !!e.code };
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
/// Los archivos de equipos que hay, con cómo está cada uno. `antes`: los que van delante si hay demasiados.
async function equiposEn(dir, antes = []) {
  const todo = await F.lista(dir),
    l = todo.map(n => ARCHIVO.exec(n)?.[1]).filter(Boolean),
    hay = new Set(l),
    van = [...new Set([...antes.filter(id => hay.has(id)), ...l])].slice(0, NOMBRES),
    m = await F.mira(
      dir,
      van.map(id => id + '.rus'),
    );
  return { todo, archivos: new Map(van.filter(id => m.has(id + '.rus')).map(id => [id, m.get(id + '.rus')])) };
}
/// `{ cl, sal }`: lo que da `laMia`.
async function escribe({ cl, sal }) {
  conf.n++;
  conf.testigo = crypto.randomBytes(8).toString('hex');
  const dato = zlib.gzipSync(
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
  conf.anterior = [conf.testigo, ...(conf.anterior || [])].slice(0, 200);
  guardaConf();
  // Lo que cambie mientras se escribe se nota en la próxima ronda.
  pendiente = false;
  try {
    leidos.set(conf.id, { marca: await F.escribe(carpeta(), conf.id + '.rus', b) });
  } catch (e) {
    pendiente = true;
    throw e;
  }
  escrito = Date.now();
}
const pon = (que, quien) => porDecir.push({ que, ...(quien ? { quien } : {}) });

// --- una ronda ---
/// Lo que ha cambiado aquí desde la última vez pasa al estado.
/// `perdido`: no se sabe qué había aquí, así que lo que conste como borrado por otros manda.
function apuntaLoMio(huerfanas, perdido) {
  const g = grupo(),
    historial = conHistorial(),
    hay = C.exporta(g, { historial, perdido });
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
  // Sin nada visto (el estado o los datos se perdieron, o son de otro día), primero lo que digan todos: lo de aquí puede ser lo viejo.
  const perdido = !visto.size;
  let mio = !perdido && apuntaLoMio(),
    cambia = false;
  for (const x of llegan) {
    C.poda(x.estado, conHistorial());
    cambia = M.une(estado, x.estado) || cambia;
  }
  if (perdido) mio = apuntaLoMio(null, true);
  if (cambia || perdido || Date.now() > faltan) {
    cambia = true;
    const antes = C.guardadas();
    const x = C.aplica(estado, { grupo: grupo(), historial: conHistorial(), ajuste });
    faltan = x.faltan;
    apuntaQuitadas(antes);
    apuntaVisto();
    apuntaLoMio(x.huerfanas);
    alJuntar();
    pendiente = true; // Lo de los demás también se guarda en el nuestro, por si aquel equipo desaparece.
  }
  apuntaVisto();
  if (cambia || mio || primera) guarda();
  primera = false;
  mirado = D.cambios();
  return cambia;
}
/// Las páginas que quita otro equipo se apuntan un día. Si son muchas, de golpe o poco a poco, puede ser un error suyo: se ofrece devolverlas,
/// y se guardan hasta que se conteste.
function leeQuitadas() {
  try {
    const x = JSON.parse(fs.readFileSync(copias.borrado(), 'utf8'));
    if (Array.isArray(x.quitadas)) return x;
  } catch {}
  return { t: 0, avisa: false, quitadas: [] };
}
function apuntaQuitadas(antes) {
  const nuevas = C.quitadas(antes);
  if (!nuevas.length) return;
  const x = leeQuitadas(),
    ahora = Date.now(),
    dice = q => JSON.stringify([q.columna.id, q.url]),
    ya = new Set(nuevas.map(dice));
  x.quitadas = [
    ...x.quitadas.filter(q => !ya.has(dice(q)) && (x.avisa || Math.abs(ahora - q.cuando) < 864e5)),
    ...nuevas.map(q => ({ ...q, cuando: ahora })),
  ].slice(-20000);
  const n = x.quitadas.length;
  if (n > 20 && n > 0.3 * (n + C.cuantas())) x.avisa = true;
  x.t = ahora;
  D.escribir(copias.borrado(), JSON.stringify(x));
}
async function ronda(ya) {
  const sec = secreto();
  porDecir = [];
  // Si la carpeta no está (un disco sin montar), no se crea: se seguiría escribiendo en un sitio que nadie mira.
  let hay, visita;
  try {
    hay = await estaCarpeta();
    if (hay) visita = await equiposEn(carpeta(), [conf.id, ...Object.keys((conf.equipos ||= {}))]);
  } catch (e) {
    if (visto.size) junta([]);
    throw e;
  }
  if (!hay) {
    if (visto.size) junta([]);
    return pon('falta');
  }
  const { archivos } = visita,
    perdido = !visto.size,
    llegan = [];
  let copiado = false,
    noToques = false,
    cerrados = 0,
    intentos = 0;
  // Los de siempre, primero; los desconocidos, al azar: llenar la carpeta de archivos falsos no puede dejar fuera a nadie para siempre.
  const conocido = id => id === conf.id || !!conf.equipos[id]?.sal,
    ids = [...archivos.keys()],
    orden = [
      ...ids.filter(conocido),
      ...ids
        .filter(id => !conocido(id))
        .map(id => [Math.random(), id])
        .sort((a, b) => a[0] - b[0])
        .map(x => x[1]),
    ];
  for (const id of orden) {
    const { marca } = archivos.get(id),
      antes = leidos.get(id);
    if (antes?.marca === marca) {
      if (antes.aviso) {
        dice(antes.aviso);
        cerrados++;
      }
      continue;
    }
    if (!conocido(id) && ++intentos > DESCONOCIDOS) continue;
    const x = await lee(id, sec),
      e = conf.equipos[id];
    if (x.mal && id === conf.id) {
      // El nuestro se vuelve a escribir, salvo que lo haya hecho un Ruster más nuevo.
      if (x.mal === 'nuevo') {
        noToques = true;
        dice({ que: 'nuevo', quien: '', id });
      } else pendiente = true;
      continue;
    }
    if (x.mal) {
      // Si con esa misma sal ya se pudo abrir, la frase es la buena: lo que está mal es el archivo.
      const que = x.mal === 'cerrado' ? (e?.sal === x.sal ? 'malo' : 'frase') : x.mal,
        aviso = { que, quien: e?.nombre || '', id };
      // Uno a medio copiar cambia al completarse, y entonces se vuelve a mirar. Si no se ha podido ni leer, en la próxima ronda.
      if (!x.luego) leidos.set(id, { marca, aviso });
      cerrados++;
      dice(aviso);
      continue;
    }
    if (!x.grupo.equals(grupo())) {
      const aviso = { que: 'grupo', quien: x.nombre, id };
      leidos.set(id, { marca, aviso });
      dice(aviso);
      continue;
    }
    if (id === conf.id) {
      leidos.set(id, { marca });
      if (perdido) llegan.push(x);
      if (x.testigo === conf.testigo) continue;
      pendiente = true;
      if ((conf.anterior || []).includes(x.testigo)) continue;
      llegan.push(x);
      const recordados = conf.anterior?.length || 0;
      // Uno que no escribimos nosotros: la carpeta de datos se copió entera a otro equipo, y los dos creen ser este. Si es más viejo que todo
      // lo que se recuerda, es uno nuestro que alguien ha vuelto a poner: con juntarlo y escribir encima basta.
      if (recordados < 200 || x.n > conf.n - recordados) copiado = true;
      else dice({ que: 'viejo', quien: conf.nombre, id });
      continue;
    }
    // Uno más viejo que el que ya se vio no puede deshacer nada, pero hay que saberlo.
    const aviso = e && x.n < e.n ? { que: 'viejo', quien: x.nombre, id } : undefined;
    if (aviso) dice(aviso);
    conf.equipos[id] = { nombre: x.nombre, t: x.t, n: Math.max(x.n, e?.n || 0), sal: x.sal };
    raros.delete(id);
    leidos.set(id, { marca, aviso });
    llegan.push(x);
  }
  for (const id of new Set([...Object.keys(conf.equipos), ...leidos.keys(), ...raros.keys()]))
    if (!archivos.has(id)) {
      leidos.delete(id);
      raros.delete(id);
      if (conf.equipos[id]) conf.equipos[id].fuera = true;
    }
  const idos = Object.keys(conf.equipos).filter(id => conf.equipos[id].fuera);
  for (const id of idos.slice(0, Math.max(0, idos.length - RECUERDA))) delete conf.equipos[id];
  // No se sabe qué había aquí y lo de los demás no se puede abrir: apuntar lo nuestro como nuevo podría pisar lo suyo.
  if (perdido && !estado.size && !llegan.length && cerrados) return;
  if (copiado) {
    conf.id = crypto.randomBytes(8).toString('hex');
    conf.sal = X.nuevaSal().toString('hex');
    conf.anterior = [];
    pendiente = true;
  }
  const mia = await laMia(),
    cambia = junta(llegan);
  if (!archivos.has(conf.id)) pendiente = true;
  if (pendiente && !noToques && (ya || cambia || !soloVisitas || Date.now() - escrito > HISTORIAL)) {
    await escribe(mia);
    soloVisitas = false;
    guarda();
  }
  await F.barre(carpeta(), visita.todo);
  conf.ultima = Date.now();
  guardaConf(true);
}
/// De los desconocidos basta con decirlo una vez.
function dice(aviso) {
  if (!aviso.quien) {
    if (aviso.que === 'frase') raros.set(aviso.id, true);
    if (porDecir.some(a => a.que === aviso.que && !a.quien)) return;
  }
  porDecir.push(aviso);
}
/// Una ronda, sabiendo qué decir si falla. Solo desde dentro de la fila.
async function hazRonda(ya) {
  if (!activo()) return;
  try {
    await ronda(ya);
  } catch (e) {
    console.error('Sincronizar:', e.message);
    pon(
      { EACCES: 'permiso', EPERM: 'permiso', EROFS: 'permiso', ENOSPC: 'lleno', ETIMEDOUT: 'colgada' }[e.code] ||
        'fallo',
    );
  }
  avisos = porDecir;
}
/// Con `ya`, también lo que se estaba dejando para luego. Sin él, vale la que ya esté esperando.
async function sincroniza(ya) {
  if (!activo()) return;
  if (va && !ya) return va;
  const p = fila(() => hazRonda(ya)).finally(() => {
    if (va === p) va = null;
  });
  va = p;
  await p;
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
  if (Math.abs(Date.now() - vuelta) < (cambiado ? TRAS_CAMBIO : CADA)) return;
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
  app.on('will-quit', espera);
}
/// Lo último que se haya tocado, antes de cerrar. Aquí se apunta seguro; en la carpeta, si da tiempo. Si no, al volver a abrir.
let ultima = null;
function alSalir() {
  if (!activo() || !visto.size || enCola) return;
  const sal = Buffer.from(conf.sal, 'hex'),
    cl = claves.get(nombreDeClave(secreto(), sal)); // Sin ella no ha dado tiempo ni a la primera ronda.
  try {
    junta([]);
    if (!cl || !pendiente || avisos.some(a => ['falta', 'permiso', 'fallo', 'colgada', 'nuevo'].includes(a.que)))
      return;
    const p = fila(async () => {
      if (activo() && (await estaCarpeta())) await escribe({ cl, sal });
    })
      .catch(e => console.error('Sincronizar al cerrar:', e.message))
      .finally(() => (ultima = null));
    ultima = p;
  } catch (e) {
    console.error('Sincronizar al cerrar:', e.message);
  }
}
/// Ya sin ventanas: se le da un momento a lo que se esté escribiendo. Si se va a reiniciar para cambiar de versión, no se espera.
let esperado = false;
function espera(e) {
  if (!ultima || esperado || Date.now() - (D.datos().versiones?.poniendo?.t || 0) < 3600e3) return;
  esperado = true;
  e.preventDefault();
  Promise.race([ultima, new Promise(n => setTimeout(n, 2000))]).finally(() => app.quit());
}

// --- activarlo, unirse y dejarlo ---
const nombreDeEquipo = () =>
  os
    .hostname()
    .replace(/\.(local|lan|home)$/i, '')
    .slice(0, 60) || 'Este equipo';
/// Todavía no se guarda la configuración: si se corta antes de juntar, es como si no se hubiera empezado.
function empieza(dir, sec, gr) {
  D.escribir(copias.antes(), C.copia());
  fs.rmSync(copias.borrado(), { force: true });
  fs.rmSync(ESTADO(), { force: true });
  vacia({
    carpeta: dir,
    id: crypto.randomBytes(8).toString('hex'),
    sal: X.nuevaSal().toString('hex'),
    nombre: nombreDeEquipo(),
    secreto: guardaSecreto(sec),
    grupo: guardaSecreto(gr),
    historial: false,
    n: 0,
    equipos: {},
  });
}
/// Quien elija la propia carpeta de dentro quiere decir la de fuera.
const deFuera = dir => (path.basename(dir) === DENTRO ? path.dirname(dir) : dir);
/// Los que ya hay en una carpeta, o ninguno. Falla si no responde.
async function losDe(dir) {
  const d = path.join(dir, DENTRO);
  return (await F.esta(d)) ? [...(await equiposEn(d)).archivos] : [];
}
const CUELGA = 'Esa carpeta no responde. Comprueba la conexión o el disco y vuelve a intentarlo',
  /// Lo que devuelven es para el usuario, y una carpeta colgada también se dice.
  conAviso = f => () =>
    f().catch(e => {
      console.error('Sincronizar:', e.message);
      return e.code === 'ETIMEDOUT' ? CUELGA : 'En esa carpeta no se puede escribir';
    });
/// El primero. Devuelve qué está mal, o nada.
const activa = dir =>
  fila(
    conAviso(async () => {
      if (!posible()) return 'No hay llavero en este equipo, y la frase no se puede guardar sin él';
      if (activo()) return 'Ya está activado';
      dir = deFuera(dir);
      if ((await losDe(dir)).length)
        return 'En esa carpeta ya se sincroniza otro equipo. Únete a él con su frase, o elige otra';
      await F.crea(path.join(dir, DENTRO));
      empieza(dir, X.nuevoSecreto(), crypto.randomBytes(32));
      junta([]);
      guardaConf();
      await hazRonda(true);
      pulsa();
      return '';
    }),
  );
/// Los archivos de `dir` que se abren con esa frase. Los más nuevos, antes, y con un tope de intentos.
async function abiertos(dir, sec) {
  const l = [],
    todos = (await losDe(dir)).sort((a, b) => b[1].t - a[1].t);
  let intentos = 0;
  for (const [id] of todos) {
    if (intentos >= 60) break;
    const x = await lee(id, sec, path.join(dir, DENTRO));
    if (!x.mal) l.push(x);
    if (!x.mal || x.mal === 'cerrado') intentos++; // Los que no son de estos no cuestan nada.
  }
  return l;
}
const une = (dir, frase) =>
  fila(
    conAviso(async () => {
      if (!posible()) return 'No hay llavero en este equipo, y la frase no se puede guardar sin él';
      if (activo()) return 'Ya está activado';
      const sec = X.lee(frase);
      if (!sec) return 'Esa frase no está bien escrita: son ocho palabras';
      dir = deFuera(dir);
      if (!(await losDe(dir)).length)
        return 'En esa carpeta no hay ningún equipo. Si está en la nube, espera a que se baje';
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
      const { huerfanas } = C.aplica(estado, { grupo: grupo(), historial: false, ajuste });
      apuntaVisto();
      apuntaLoMio(huerfanas);
      apuntaVisto();
      guarda();
      guardaConf();
      alJuntar();
      await hazRonda(true);
      pulsa();
      return '';
    }),
  );
/// Se deja de sincronizar aquí. Lo que ya está en este equipo se queda, y los demás siguen.
async function deja() {
  if (!activo()) return;
  const f = archivo(),
    dir = carpeta();
  vacia(null);
  clearInterval(reloj);
  for (const g of [CONF(), ESTADO()]) fs.rmSync(g, { force: true });
  delete D.datos().sincronizado;
  D.guardar();
  try {
    if (await F.esta(dir)) await F.quita(f);
  } catch (e) {
    console.error('Sincronizar:', e.message);
  }
}
const apaga = () => fila(deja);
/// `antes`: como estaba al activarlo, y se deja de sincronizar. `borrado`: vuelve, en todos, lo que otro equipo quitó. No quita nada.
const vuelve = cual =>
  fila(async () => {
    if (cual === 'antes') {
      const t = fs.readFileSync(copias.antes(), 'utf8');
      await deja();
      C.restaura(t, ajuste);
    } else {
      C.recupera(leeQuitadas().quitadas);
      alJuntar();
    }
    fs.rmSync(copias[cual](), { force: true });
    await hazRonda(true);
  });
function olvidaBorrado() {
  fs.rmSync(copias.borrado(), { force: true });
}
/// Con la frase nueva se vuelve a cifrar solo lo de este equipo: los demás tienen que escribirla.
const cambiaFrase = () =>
  fila(async () => {
    if (!activo()) return '';
    await hazRonda(true); // Lo que tengan los demás, antes de dejar de poder leerlo.
    const s = X.nuevoSecreto();
    pone(s);
    await hazRonda(true);
    return X.escribe(s);
  });
/// La que se ha puesto en otro equipo.
const ponFrase = frase =>
  fila(
    conAviso(async () => {
      if (!activo()) return '';
      const sec = X.lee(frase);
      if (!sec) return 'Esa frase no está bien escrita: son ocho palabras';
      const l = (await abiertos(conf.carpeta, sec)).filter(x => x.id !== conf.id);
      if (!l.some(x => x.grupo.equals(grupo()))) return 'Esa frase no abre lo de ningún otro equipo';
      pone(sec);
      await hazRonda(true);
      return '';
    }),
  );
function pone(sec) {
  conf.secreto = guardaSecreto(sec);
  conf.sal = X.nuevaSal().toString('hex');
  otraVez();
}
function otraVez() {
  leidos.clear();
  raros.clear();
  pendiente = true;
  soloVisitas = false;
  guardaConf();
}
/// Quita su archivo. Lo que ese equipo ya tenía sigue en él.
const quitaEquipo = id =>
  fila(async () => {
    if (!activo() || !ARCHIVO.test(id + '.rus') || id === conf.id) return;
    await hazRonda(true);
    try {
      if (await estaCarpeta()) await F.quita(archivo(id));
    } catch (e) {
      console.error('Sincronizar:', e.message);
    }
    await hazRonda();
  });
const ponNombre = n =>
  fila(() => {
    n = String(n).replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!activo() || !n || n === conf.nombre) return;
    conf.nombre = n;
    otraVez();
    return hazRonda(true);
  });
const ponHistorial = si =>
  fila(() => {
    if (!activo()) return;
    conf.historial = !!si;
    otraVez();
    return hazRonda(true);
  });
const cuando = f => {
  try {
    return JSON.parse(fs.readFileSync(f, 'utf8')).t;
  } catch {
    return 0;
  }
};
function ficha() {
  const q = leeQuitadas();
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
    borrado: q.avisa ? q.t : 0,
    equipos: [
      ...Object.entries(conf.equipos || {})
        .filter(([id, e]) => id !== conf.id && !e.fuera)
        .map(([id, { nombre, t }]) => ({ id, nombre, t })),
      ...[...raros.keys()].slice(0, 20).map(id => ({ id, nombre: '', t: 0 })),
    ],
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
  olvidaBorrado,
  cambiaFrase,
  ponFrase,
  frase: () => X.escribe(secreto()),
  quitaEquipo,
  ponNombre,
  ponHistorial,
  ficha,
  alSalir,
};
