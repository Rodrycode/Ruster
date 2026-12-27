'use strict';
// Subtítulos de lo que suena en una pestaña, reconocidos en el equipo. Los pinta una vista de Ruster encima de la página: la web no se entera.
// El sonido sale de la pestaña, nunca del micrófono, va del todo por memoria y no se guarda. Con vídeo protegido no se intenta.
const { WebContentsView, ipcMain, session } = require('electron'),
  path = require('path');
const D = require('../storage/data'),
  I = require('./translate'),
  P = require('./pieces');
const mandos = { motor: path.join(__dirname, 'voice-engine.js') }; // Las pruebas ponen otro.
const PROTEGIDO = 'Este vídeo está protegido: no se le pueden poner subtítulos',
  ALTO = 104;
/// Uno a la vez: `{ v, p, vista, l, estado, … }`.
let ahora = null;
const motor = require('./engine')({
  archivo: () => mandos.motor,
  nombre: 'Subtítulos de Ruster',
  quieto: 0, // Se cierra al quitarlos.
  al: m => {
    if (ahora?.estado !== 'oye') return;
    if (m.mal) return falla('Los subtítulos se han parado');
    if (m.justo && !ahora.justo) {
      ahora.justo = true;
      manda();
    }
    if (m.lineas) ahora.vista.webContents.send('subtitulos', { lineas: m.lineas.map(String) });
  },
  alCaer: () => ahora?.estado === 'oye' && falla('Los subtítulos se han parado'),
});
const idiomas = () =>
  Object.keys(P.mandos.piezas)
    .map(k => /^voz-(\w+)$/.exec(k)?.[1])
    .filter(Boolean);
const piezas = l => ['oido', `voz-${l}`],
  pesa = (l, v) => P.faltan(piezas(l), v.privada).reduce((n, k) => n + P.tamano(k), 0);
/// El de la página, si se sabe reconocer; si no, el último que se usó.
function idioma(p) {
  const l = idiomas();
  return [p.traduce?.de, D.datos().vozSubtitulos, 'es'].find(x => l.includes(x)) || l[0];
}
const protegido = p => [...(p.videos?.values() || [])].some(x => x.drm);
/// «si», si se están poniendo en esa pestaña; «puede», si suena algo o hay un vídeo.
const estado = p => {
  if (!I.posible || !p?.vista || !D.origen(p.vista.webContents.getURL())) return '';
  if (ahora?.p === p) return 'si';
  return p.vista.webContents.isCurrentlyAudible() || [...(p.videos?.values() || [])].some(x => x.area) ? 'puede' : '';
};

/// Lo que enseña la vista cuando no hay frases que poner.
function manda() {
  if (!ahora) return;
  const { v, l, estado, mal, van, total, justo } = ahora;
  ahora.vista.webContents.send('subtitulos', {
    estado,
    l,
    mal: mal || '',
    van: van || 0,
    total: total || 0,
    justo: !!justo,
    pesa: pesa(l, v),
    idiomas: idiomas().map(l => ({ l, nombre: I.nombre(l) })),
  });
}
const pon = x => {
  Object.assign(ahora, x);
  manda();
};
function falla(mal) {
  motor.para();
  pon({ estado: 'mal', mal });
}
/// Una sesión aparte y en memoria: solo puede captar la pestaña que se le da aquí.
let suya;
function sesion() {
  if (suya) return suya;
  suya = session.fromPartition('ruster-subtitulos');
  suya.setPermissionRequestHandler((_, k, sigue) => sigue(k === 'display-capture'));
  suya.setPermissionCheckHandler(() => false);
  suya.webRequest.onBeforeRequest((d, sigue) => sigue({ cancel: !d.url.startsWith('file:') }));
  suya.setDisplayMediaRequestHandler((r, sigue) => {
    const f = ahora?.estado === 'oye' && !protegido(ahora.p) && ahora.p.vista?.webContents.mainFrame;
    // `enableLocalEcho`: que se siga oyendo.
    sigue(f ? { video: f, audio: f, enableLocalEcho: true } : {});
  });
  return suya;
}
function abre(v, p) {
  const vista = new WebContentsView({
      webPreferences: {
        preload: path.join(__dirname, '../ui/preload-subtitles.js'),
        session: sesion(),
        sandbox: true,
        contextIsolation: true,
        backgroundThrottling: false,
      },
    }),
    wc = vista.webContents;
  vista.setBackgroundColor('#00000000');
  wc.on('will-navigate', e => e.preventDefault());
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  v.teclas(wc);
  ahora = { v, p, vista, l: idioma(p), estado: 'pide' };
  p.vista.webContents.once('destroyed', () => para(p));
  v.w.contentView.addChildView(vista);
  coloca(v);
  return wc.loadFile(path.join(__dirname, '../ui/subtitles.html'));
}
/// Encima de la página, abajo, dejando ver los mandos del vídeo. A pantalla completa, también el aviso de cómo salir.
function coloca(v) {
  if (!ahora) return;
  // La pestaña se puede llevar a otra ventana.
  if (!v.pestanas.includes(ahora.p)) return ahora.v === v && para();
  if (ahora.v !== v) return para();
  const z = v.sitioDe(ahora.p),
    ancho = Math.min(820, z.width - 24);
  ahora.vista.setBounds({
    x: z.x + ((z.width - ancho) >> 1),
    y: z.y + Math.max(0, z.height - ALTO - (v.completa ? 110 : 64)),
    width: ancho,
    height: ALTO,
  });
  ahora.vista.setVisible(v.aLaVista().includes(ahora.p));
}
/// Los pone o los quita.
async function cambia(v, p = v.actual) {
  if (ahora?.p === p) return para();
  if (!estado(p)) return;
  para();
  await abre(v, p);
  const y = ahora;
  if (y?.p !== p) return;
  v.pinta();
  if (protegido(p)) return falla(PROTEGIDO);
  // Bajar algo siempre se pregunta. Si ya está, empieza.
  if (pesa(y.l, v)) return manda();
  return empieza();
}
async function empieza() {
  const y = ahora,
    { v, p, l } = y;
  motor.para();
  if (!v.privada && D.datos().vozSubtitulos !== l) {
    D.datos().vozSubtitulos = l;
    D.guardar();
  }
  const corta = new AbortController(),
    sigue = () => ahora === y && y.corta === corta;
  y.corta?.abort();
  y.corta = corta;
  pon({ mal: '', justo: false, van: 0, total: pesa(l, v), estado: pesa(l, v) ? 'baja' : 'abre' });
  try {
    let visto = 0;
    await P.baja(piezas(l), {
      v,
      signal: corta.signal,
      avance: (van, total) => {
        if (!sigue() || (Date.now() - visto < 200 && van < total)) return;
        visto = Date.now();
        pon({ van, total });
      },
    });
    if (!sigue()) return;
    pon({ estado: 'abre' });
    await motor.pide('empieza', { motor: P.archivos('oido', v.privada), voz: P.archivos(`voz-${l}`, v.privada) });
    if (!sigue()) return;
    if (protegido(p)) return falla(PROTEGIDO);
    pon({ estado: 'oye' });
    // Chromium pide un gesto para captar, y el de verdad ha sido en Ruster.
    if (!(await y.vista.webContents.executeJavaScript('capta()', true)) && sigue())
      falla('No se ha podido oír esta pestaña');
  } catch (e) {
    if (!sigue()) return;
    if (corta.signal.aborted) return pon({ estado: 'pide', corta: null });
    console.error('Subtítulos:', e.message);
    falla(e.para || 'No se han podido poner los subtítulos');
  }
}
/// Los quita. Con `p`, solo si son los de esa pestaña.
function para(p) {
  if (!ahora || (p && ahora.p !== p)) return;
  const { v, vista, corta } = ahora;
  ahora = null;
  corta?.abort();
  motor.para();
  if (!v.w.isDestroyed()) {
    v.w.contentView.removeChildView(vista);
    v.pinta();
  }
  if (!vista.webContents.isDestroyed()) vista.webContents.close();
}
/// Ha llegado otra página, o el vídeo ha resultado estar protegido.
const nueva = p => para(p);
function mira(p) {
  if (ahora?.p === p && ahora.estado !== 'mal' && protegido(p)) falla(PROTEGIDO);
}
ipcMain.on('subtitulos', (e, o, x) => {
  if (!ahora || e.sender !== ahora.vista.webContents || e.senderFrame !== e.sender.mainFrame) return;
  if (o === 'cierra') return para();
  if (o === 'cancela') return ahora.corta?.abort();
  if (o === 'empieza' && ['pide', 'mal'].includes(ahora.estado) && !protegido(ahora.p)) return empieza();
  if (o === 'idioma' && idiomas().includes(x) && x !== ahora.l) {
    ahora.corta?.abort();
    ahora.corta = null;
    motor.para();
    ahora.l = x;
    if (pesa(x, ahora.v)) return pon({ estado: 'pide', mal: '' });
    return empieza();
  }
  // Con la pestaña detrás no se escribe: no lo ve nadie.
  if (
    o === 'suena' &&
    ahora.estado === 'oye' &&
    x instanceof Float32Array &&
    x.length <= 16384 &&
    ahora.v.actual === ahora.p
  )
    motor.manda('oye', x);
});
module.exports = { cambia, coloca, estado, mandos, mira, nueva, para, vivo: motor.vivo };
