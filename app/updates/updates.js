'use strict';
// Las versiones nuevas de Ruster: cuándo se pregunta a GitHub, qué se ha encontrado y cómo se avisa.
const fs = require('fs'),
  path = require('path'),
  { app, net, session } = require('electron');
const B = require('./download'),
  D = require('../storage/data'),
  I = require('./install'),
  M = require('./manifest'),
  P = require('../network/proxy'),
  PP = require('../profiles/profiles'),
  canal = require('../profiles/channel'),
  candados = require('../profiles/locks'),
  S = require('../windows/shared'),
  { guardaSesion } = require('../windows/saved-session');
const SITIO = 600e6; // Lo que ocupa además al instalarse.
/// De aquí salen todas las direcciones: de lo que conteste GitHub no se usa ninguna. Las pruebas ponen su servidor.
const CONF = {
  api: `https://api.github.com/repos/${M.REPO}/releases?per_page=100`,
  web: `https://github.com/${M.REPO}/releases`,
  version: app.getVersion(),
  edicion: M.edicion({
    plataforma: process.platform,
    arq: process.arch,
    rosetta: app.runningUnderARM64Translation,
    sistema: require('os').release(),
    electron: process.versions.electron,
  }),
  publicas: M.claves(fs.readFileSync(path.join(__dirname, 'public-key.txt'), 'utf8')),
  modo: I.modo(),
  prepara: I.prepara,
};
let mirando = null,
  mal = '',
  // Por dónde va: nada, «bajando», «lista» o «instalando».
  paso = '',
  va = 0,
  de = 0,
  fallo = '',
  corta = null,
  listo = null, // El instalador ya comprobado: dónde está y cómo tiene que ser.
  alCerrar = null;

const guardado = () => (D.datos().versiones ||= {});
/// Lo que ya se sabe, para todos los perfiles: se pregunta y se avisa una sola vez, sea cual sea el que esté abierto.
const COMUN = ['mirado', 'intento', 'nueva', 'avisada'],
  comun = () => path.join(PP.raiz(), 'perfiles', 'versiones.json');
function recoge() {
  if (!PP.hay()) return;
  try {
    const x = JSON.parse(fs.readFileSync(comun(), 'utf8')),
      g = guardado();
    if (!(Math.max(x.mirado || 0, x.intento || 0) >= Math.max(g.mirado || 0, g.intento || 0))) return;
    for (const k of COMUN) if (k in x) g[k] = x[k];
  } catch {}
}
function reparte() {
  if (!PP.hay()) return;
  try {
    const g = guardado(),
      t = `${comun()}.${process.pid}.tmp`;
    fs.writeFileSync(t, JSON.stringify(Object.fromEntries(COMUN.map(k => [k, g[k]]))), { mode: 0o600 });
    fs.renameSync(t, comun());
  } catch (e) {
    console.error('Versiones nuevas:', e.message);
  }
}
/// La que hay, si sigue siendo más nueva que esta: tras actualizar, lo apuntado ya no vale.
const nueva = () => {
  const n = guardado().nueva;
  return n && M.mayor(n.version, CONF.version) ? n : null;
};
const estado = () => ({
  version: CONF.version,
  mirado: guardado().mirado || 0,
  buscando: !!mirando,
  mal,
  nueva: nueva(),
  dentro: puede(), // Si no, solo queda bajarla de su página.
  paso,
  va,
  de,
  fallo,
});
/// Sin clave con la que comprobarla, o si aquí no se puede instalar, no se baja nada.
const puede = () => !!(CONF.publicas.length && CONF.modo && CONF.edicion);
const carpeta = () => path.join(PP.raiz(), 'actualizacion'),
  candado = () => path.join(PP.raiz(), 'actualizacion.candado');
/// Se cuenta a los Ajustes que estén abiertos.
function cuenta() {
  for (const v of S.ventanas)
    for (const { url, vista } of v.pestanas)
      if (url.startsWith('ruster://ajustes/') && vista && !vista.webContents.isDestroyed())
        vista.webContents.send('pagina', { versiones: estado() });
}

/// Con la sesión normal, para salir por su proxy, y sin cookies: GitHub no sabe quién pregunta.
async function pide(url) {
  const s = session.defaultSession;
  await P.espera(s);
  await require('../network/vpn').listo();
  const r = await s.fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw Object.assign(Error('respuesta ' + r.status), { codigo: r.status });
  return Buffer.from(await r.arrayBuffer());
}
const busca = () => {
  if (!mirando) {
    guardado().intento = Date.now();
    reparte();
    mirando = pide(CONF.api)
      .then(b => {
        const g = guardado();
        g.nueva = M.laNueva(JSON.parse(b), CONF.version, CONF.edicion);
        g.mirado = Date.now();
        mal = '';
        D.guardar();
      })
      .catch(e => {
        console.error('Versiones nuevas:', e.message);
        mal = [403, 429].includes(e.codigo)
          ? 'GitHub no admite más consultas desde esta conexión por ahora. Prueba dentro de una hora.'
          : 'No se ha podido mirar. Comprueba la conexión.';
      })
      .finally(() => {
        mirando = null;
        reparte();
        cuenta();
      });
    cuenta();
  }
  return mirando;
};

/// Una vez por versión, con Ruster delante y sin tapar otra cosa. Si no es buen momento, se espera a que lo sea.
function avisa() {
  const g = guardado(),
    n = nueva();
  if (!n || g.avisada === n.version) return;
  const v = [...S.ventanas].find(x => !x.privada && !x.emergente && !x.w.isDestroyed() && x.w.isFocused());
  if (!v || v.abierto || v.enPanel) return;
  v.abre('version', { version: n.version, dentro: puede() });
  g.avisada = n.version;
  reparte();
  D.guardar();
}

/// Baja el instalador de la nueva y lo deja comprobado. No instala nada.
async function baja() {
  const n = nueva();
  if (!n || !puede() || paso) return;
  if (![1, 2].some(() => candados.coge(candado(), 4 * 3600e3))) {
    fallo = 'Ya la está bajando otro perfil. Instálala desde él.';
    return cuenta();
  }
  paso = 'bajando';
  va = de = 0;
  fallo = '';
  const c = (corta = new AbortController());
  let dicho = 0;
  const pinta = setInterval(() => {
    if (va === dicho) return;
    dicho = va;
    cuenta();
  }, 250);
  cuenta();
  try {
    const u = `${CONF.web}/download/${n.tag}/`;
    let a;
    try {
      const [j, f] = await Promise.all([pide(u + 'update.json'), pide(u + 'update.json.sig')]);
      a = M.archivo(M.abre(j, f, CONF.publicas), n.version, CONF.edicion);
    } catch (e) {
      // Lo que no ha llegado se puede repetir. Lo que ha llegado y no es bueno, no se instala.
      throw Object.assign(
        B.falla(
          e.codigo === 404 ||
            !(e.codigo || e.name === 'TypeError' || e.name === 'TimeoutError' || /net::/.test(e.message))
            ? 'No se ha podido comprobar que esta versión sea de Ruster, así que no se instala.'
            : 'La descarga se ha cortado. Vuelve a intentarlo.',
        ),
        { cause: e },
      );
    }
    de = a.tam;
    const dir = carpeta(),
      ruta = path.join(dir, a.nombre);
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    B.limpia(dir, a.nombre);
    if (!(await B.vale(ruta, a))) {
      fs.rmSync(ruta, { force: true });
      if (!(await B.cabe(dir, a.tam + SITIO))) throw B.falla('No queda sitio en el disco para la versión nueva.');
      await B.baja({
        url: u + a.nombre,
        destino: ruta,
        a,
        signal: c.signal,
        avance: x => (va = x),
      });
    }
    if (c.signal.aborted) throw Error('cancelada');
    listo = { ruta, a, version: n.version };
    paso = 'lista';
    avisaLista();
  } catch (e) {
    paso = '';
    if (!c.signal.aborted) {
      console.error('Bajar la versión nueva:', e.cause?.message || e.message);
      fallo = e.para || 'No se ha podido bajar. Vuelve a intentarlo.';
    }
  }
  clearInterval(pinta);
  candados.suelta(candado());
  cuenta();
}
const cancela = () => {
  if (paso === 'bajando') corta.abort();
};
/// Cuando acaba de bajar, por si se estaba mirando otra cosa.
function avisaLista() {
  const v = [...S.ventanas].find(x => !x.privada && !x.emergente && !x.w.isDestroyed() && x.w.isFocused());
  if (!v || v.abierto || v.enPanel || v.actual?.url.startsWith('ruster://ajustes/')) return;
  v.abre('version', { version: listo.version, lista: true });
}
/// Instala la que está lista, cierra Ruster y lo vuelve a abrir con sus pestañas. `sale` cierra Ruster.
let cerrados = []; // Los demás perfiles que se han cerrado para poder instalar.
async function instala(sale) {
  if (paso !== 'lista') return;
  paso = 'instalando';
  fallo = '';
  cuenta();
  try {
    // Entero y otra vez: puede llevar horas en el disco.
    if (!(await B.vale(listo.ruta, listo.a))) {
      fs.rmSync(listo.ruta, { force: true });
      paso = '';
      throw B.falla('El archivo ha cambiado desde que se bajó. Vuelve a bajarlo.');
    }
    await cierraOtros(listo.version);
    alCerrar = await CONF.prepara(CONF.modo, listo.ruta, listo.a);
    guardaSesion();
    PP.apuntaReabrir([PP.actual(), ...cerrados]);
    guardado().poniendo = { version: listo.version, t: Date.now() };
    D.ya();
    app.once('will-quit', alCerrar);
    sale();
  } catch (e) {
    console.error('Instalar la versión nueva:', e.cause?.message || e.message);
    if (paso) paso = 'lista';
    vuelveAAbrir();
    fallo = e.para || 'No se ha podido instalar.';
  }
  cuenta();
}
/// No se cambia el programa con otro perfil usándolo.
async function cierraOtros(version) {
  const l = await canal.abiertos();
  if (!l.length) return;
  const quedan = await canal.cierra(
    l.map(x => x.id),
    { version },
  );
  cerrados = l.map(x => x.id).filter(id => !quedan.includes(id));
  if (quedan.length)
    throw B.falla(`Cierra antes el perfil «${PP.datosDe(quedan[0]).nombre}»: tiene algo que no se deja cerrar.`);
}
/// Al final no se instala: los que se cerraron para eso vuelven.
function vuelveAAbrir() {
  PP.apuntaReabrir(null);
  for (const id of cerrados.splice(0)) PP.lanza(id);
}
/// Lo pide otro perfil, que es el que instala: este se cierra y luego vuelve con sus pestañas.
let porOtro = false;
function cierraPorOtro(version, sale) {
  porOtro = true;
  guardaSesion();
  guardado().poniendo = { version, t: Date.now() };
  D.ya();
  sale();
}
/// Una página ha pedido no cerrarse y el usuario se ha quedado: no se instala hasta que lo vuelva a pedir.
function seQueda() {
  if (porOtro) {
    porOtro = false;
    delete guardado().poniendo;
    return D.guardar();
  }
  if (!alCerrar) return;
  app.off('will-quit', alCerrar);
  vuelveAAbrir();
  alCerrar = null;
  delete guardado().poniendo;
  paso = 'lista';
  D.guardar();
  cuenta();
}
/// ¿Se acaba de reiniciar para actualizar? Entonces vuelven las pestañas, aunque no esté puesto «Seguir donde lo dejé».
let puesta = null;
function vuelve() {
  const p = guardado().poniendo;
  if (!p) return false;
  delete guardado().poniendo;
  D.guardar();
  puesta = p;
  return Date.now() - p.t < 3600e3;
}
/// Y se dice cómo ha ido.
function cuentaComoHaIdo() {
  if (!puesta) return;
  const v = [...S.ventanas].find(x => !x.privada && !x.emergente && !x.w.isDestroyed()),
    bien = !M.mayor(puesta.version, CONF.version);
  if (bien) B.limpia(carpeta());
  else fallo = 'No se ha podido instalar. Cierra también WhatsApp Web, si lo tienes aparte, y vuelve a intentarlo.';
  v?.avisa(bien ? `Ruster se ha actualizado a la ${CONF.version}` : 'No se ha podido actualizar Ruster', {
    texto: 'Ver',
    hacer: () => v.abreInterna('ruster://ajustes/#acerca'),
  });
  puesta = null;
}
function vigila(abriendo) {
  recoge();
  if (D.datos().versionesSolas === false) return;
  avisa();
  if (net.isOnline() && M.toca({ ...guardado(), abriendo })) busca().then(avisa);
}
/// Unos minutos después de abrir, para no estorbar al arranque, y luego una vez al día.
function inicia() {
  setTimeout(cuentaComoHaIdo, 1500);
  setTimeout(() => {
    vigila(true);
    setInterval(vigila, 60e3);
  }, 3 * 60e3);
}
module.exports = {
  CONF,
  estado,
  inicia,
  busca,
  avisa,
  vigila,
  guardado,
  nueva,
  baja,
  cancela,
  instala,
  seQueda,
  cierraPorOtro,
  vuelve,
  cuentaComoHaIdo,
};
