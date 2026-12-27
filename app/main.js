'use strict';
// Ruster: Chromium (Electron) con la ventana, el escudo y las funciones de Ruster. Aquí solo se arranca: cada cosa está en su carpeta.
const { app, session } = require('electron');
const fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url');

const MAC = process.platform === 'darwin',
  LINUX = process.platform === 'linux';

// El orden importa: el nombre, cómo se presenta ante las webs y la carpeta de datos, antes de que nadie los use.
app.setName('Ruster');
const { CHROME, nombra } = require('./network/user-agent');
if (process.platform === 'win32') app.setAppUserModelId('com.yuanxrodry.ruster');
// Antes que cualquier otro archivo de Ruster: los textos y el idioma del motor salen de aquí.
const I = require('./i18n');
app.commandLine.appendSwitch('lang', I.arranca());
require('./network/languages').sinRepetir(process.env, process.platform, I.mandos.listo ? I.t.idioma : '');
// En Linux el motor no habla si no se le dice. Las webs siguen sin ver las voces (inject/preload.js): son muchas y dirían qué equipo es.
if (LINUX) app.commandLine.appendSwitch('enable-speech-dispatcher');
// Los nombres que las webs piden por adelantado se consultan por la conexión normal aunque haya proxy o Tor: medido, y con esto no se piden.
app.commandLine.appendSwitch('blink-settings', 'dnsPrefetchingEnabled=false');
// Un programa WebAssembly que se sale de su memoria tiene que recibir un error y seguir. El motor lo deja en manos de una señal del
// sistema que aquí nadie recoge, y se cerraba la pestaña. Así lo comprueba él mismo: un 9 % más lento, y solo en cálculos muy pesados.
app.commandLine.appendSwitch('disable-features', 'WebAssemblyTrapHandler');
// El visor de PDF del motor ya sabe escribir encima, además de dibujar y subrayar, pero de serie lo trae apagado.
app.commandLine.appendSwitch('enable-features', 'PdfInk2:text-annotations/true');
// Con NVIDIA en Linux, cada fotograma de vídeo fallaba al compartirse por memoria de la gráfica y había que repetirlo.
if (LINUX && fs.existsSync('/proc/driver/nvidia'))
  app.commandLine.appendSwitch('disable-gpu-memory-buffer-video-frames');
// Lo que sea de todos los perfiles y haga falta antes, como el idioma, se lee por encima de esto o en `PP.raiz()`, la del principal.
const PP = require('./profiles/profiles');
PP.elige(); // Desde aquí, la carpeta de datos es la del perfil.
const web = require('./windows/web-app');

const D = require('./storage/data'),
  E = require('./shield/shield'),
  A = require('./windows/appearance'),
  V = require('./windows/window'),
  tema = require('./windows/theme');
const { Ventana, ventanas, todas } = V;
const AV = require('./downloads/media-finder'),
  B = require('./downloads/media-download'),
  C = require('./claude/browser-control'),
  G = require('./downloads/downloads'),
  IP = require('./language/pieces'),
  L = require('./network/learned-sites'),
  N = require('./updates/updates'),
  O = require('./downloads/torrent'),
  T = require('./network/tor'),
  W = require('./network/third-party'),
  Q = require('./storage/clear-data'),
  R = require('./network/vpn'),
  X = require('./shield/broken-site'),
  previa = require('./storage/previous-session'),
  reinicio = require('./windows/restart'),
  { abreSesion, congela } = require('./windows/saved-session'),
  { abreCarpeta } = require('./downloads/folders'),
  { atajosDelSistema, menuDeMac } = require('./windows/app-menu'),
  { abre, abreModo, deSiempre, direcciones, enfocada, modo } = require('./windows/open'),
  { daPieza, pieza, prepara } = require('./network/session'),
  Z = require('./extensions/extensions'),
  { preguntaDefecto } = require('./windows/default-browser');
// Los que contestan a la interfaz, a las páginas de Ruster, a las webs y a Chromium.
require('./ui/handlers');
require('./pages/handlers');
require('./windows/web-messages');
require('./windows/pdf');
require('./windows/sign-in');

/// Lo que no es de la aplicación se abre en el navegador.
Ventana.fuera = u => PP.lanza(PP.actual(), [u]);
Ventana.bajable = (u, todas, p) =>
  todas ? B.posible() && !!D.origen(u) : B.conocida(u) || (B.posible() && AV.lleva(p));
/// Las pestañas fijadas vuelven aunque no se siga donde se dejó, dormidas, y delante lo que se haya pedido abrir.
const conFijadas = l => {
  const p = web || deSiempre() ? [] : previa.fijadas();
  if (!p.length) return abre(l);
  const [v] = abreSesion([{ pestanas: p, actual: -1 }]);
  return l.length ? abre(l) : v.nueva(D.datos().inicio);
};
let saliendo = false;
Ventana.salir = () => {
  saliendo = true;
  app.quit();
};
Ventana.alQuedarse = () => {
  saliendo = false;
  congela(false);
  N.seQueda();
  reinicio.seQueda();
};
if (!app.requestSingleInstanceLock()) app.quit();
else {
  require('./network/engine-proxy').espera();
  // Solo en el primero: otro Ruster que se abre y se va no puede borrar lo de este.
  if (!web && D.datos().bloqueaTerceros) W.bloquea();
  app.on('second-instance', (_, a, dir) => {
    const l = direcciones(a.map(x => (/^[\w-]+:|^--/.test(x) ? x : path.resolve(dir, x))));
    if (!web && modo(a)) return abreModo(modo(a), l);
    if (!l.length && !web) deSiempre() && !a.includes('--nueva') ? abreModo(deSiempre(), l) : new Ventana().nueva();
    else abre(l);
  });
  const pendientes = [];
  let listo = false;
  /// En Mac el sistema se lo da a cualquiera de los que estén abiertos: si es de otro perfil, se le pasa.
  const deFuera = u => {
    if (!web && PP.hay() && PP.paraEnlaces() !== PP.actual()) return PP.lanza(PP.paraEnlaces(), [u]);
    listo ? abre([u]) : pendientes.push(u);
  };
  app.on('open-url', (e, u) => {
    e.preventDefault();
    if (/^(https?|magnet):/.test(u)) deFuera(u);
  });
  app.on('open-file', (e, f) => {
    e.preventDefault();
    deFuera(pathToFileURL(f).href);
  });
  app.on('activate', () => {
    if (ventanas.size) return;
    // En Mac se puede cerrar todo sin salir: lo que se acaba de cerrar pasa a ser la sesión anterior.
    if (!web) previa.ventanas = D.datos().sesion;
    conFijadas([]);
  });
  app.on('window-all-closed', () => {
    if (!MAC || saliendo) app.quit();
  });
  if (!web) app.on('will-quit', Q.sale);
  app.on('before-quit', () => {
    saliendo = true;
    congela(true);
    D.ya();
    T.para();
    R.para();
    O.para();
    IP.olvida();
  });
  if (!web) app.on('browser-window-focus', PP.usado);
  app.whenReady().then(async () => {
    V.conecta({
      preparaSesion: prepara,
      abrirDescargas: v => G.bajadas.filter(b => b.de === (v?.privada || null)),
      alCerrarUltima: n => {
        G.alCerrar();
        if (![...ventanas].some(v => v.privada)) {
          E.olvida();
          L.olvidaPrivadas();
          IP.olvida();
        }
        if (!n && saliendo) app.quit();
      },
    });
    tema.aplica(); // Antes de la primera ventana, para que no se abra en uno y cambie al otro.
    A.aplica();
    E.alAvisar(todas);
    T.alAvisar(todas);
    R.alAvisar(todas);
    E.iniciar();
    require('./shield/phishing').iniciar();
    prepara(session.defaultSession, false);
    R.listo().catch(e => console.error('VPN:', e.message));
    if (!web)
      try {
        Z.inicia();
      } catch (e) {
        console.error('Extensiones:', e.message);
      }
    if (!web) {
      C.escuchar();
      setTimeout(V.traeIconos, 50);
      if (app.isPackaged) setTimeout(preguntaDefecto, 2500);
    }
    require('electron')
      .components?.whenReady()
      .then(
        () => process.env.RUSTER_DEBUG && console.log('Widevine BIEN'),
        e =>
          console.error(
            'Widevine:',
            e.message,
            (e.errors || []).map(x => `${x.message} ${x.code ?? ''} ${JSON.stringify(x)}`).join('; '),
          ),
      );
    if (!web) await Q.abre();
    menuDeMac();
    if (web) return abre([]);
    previa.ventanas = D.datos().sesion;
    const l = [...pendientes, ...direcciones(process.argv)];
    listo = true;
    G.inicia({ abreCarpeta, enfocada });
    X.inicia({ ua: CHROME, nombra, pieza, piezas: s => s.protocol.handle('ruster-pieza', daPieza) });
    if (app.isPackaged) N.inicia();
    atajosDelSistema();
    require('./profiles/handlers').inicia();
    require('./sync/handlers').inicia();
    if (modo(process.argv)) return abreModo(modo(process.argv), l);
    if (deSiempre()) return abre(l);
    if ((N.vuelve() || reinicio.vuelve() || D.datos().restaurar) && previa.cuantas() && !l.length)
      abreSesion(previa.coge());
    else conFijadas(l);
  });
}
module.exports = { bajadas: G.bajadas, preguntaDefecto };
