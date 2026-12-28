'use strict';
// El icono de Ruster: uno de los que trae o una imagen del usuario.
const { app, nativeImage, dialog, BrowserWindow } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  D = require('../storage/data'),
  P = require('../profiles/profiles'),
  I = require('../profiles/badge'),
  { ponAccesos } = require('./shortcut-icon'),
  web = require('./web-app'),
  { t } = require('../i18n');
const NOMBRES = [
    t('iconos.deSiempre'),
    t('iconos.planetaCaracter'),
    t('iconos.rSombrero'),
    t('iconos.incognitoNoche'),
    t('iconos.planetaAnillo'),
    t('iconos.galloGafas'),
    t('iconos.galloNegro'),
    t('iconos.mundoGafas'),
    t('iconos.rCinta'),
    t('iconos.escudo'),
    t('iconos.neon'),
  ],
  SERIE = '2';
const LINUX = process.platform === 'linux',
  MAC = process.platform === 'darwin',
  WINDOWS = process.platform === 'win32',
  mio = () => path.join(app.getPath('userData'), 'icono-mio.png'),
  suyo = (i, e) => path.join(__dirname, '../icons', i + '.' + e);
const cual = () => {
  const i = D.datos().icono;
  return i === 'mio' && fs.existsSync(mio()) ? 'mio' : NOMBRES[+i] && /^\d+$/.test(i) ? i : SERIE;
};
const archivo = (i = cual()) => (i === 'mio' ? mio() : suyo(i, 'png'));
/// El de las ventanas y el Dock: en un perfil lleva un punto de su color.
let hecho = '';
const deVentana = () => {
  if (!P.actual() || web) return archivo();
  try {
    const de = archivo(),
      k = `${de} ${fs.statSync(de).mtimeMs} ${P.este()?.color}`;
    if (k !== hecho) I.hazIcono(P.actual(), de);
    hecho = k;
    return I.icono(P.actual());
  } catch (e) {
    console.error('Icono del perfil:', e.message);
    return archivo();
  }
};
const url = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const lista = () => ({
  cual: cual(),
  lista: [
    ...[SERIE, ...NOMBRES.keys()]
      .map(String)
      .filter((x, n, l) => l.indexOf(x) === n)
      .map(i => ({ id: i, nombre: NOMBRES[i], foto: url(suyo(i, 'png')) })),
    ...(fs.existsSync(mio()) ? [{ id: 'mio', nombre: t('iconos.tuyo'), foto: url(mio()) }] : []),
  ],
});
/// El icono que manda en el lanzador de Linux: lleva el identificador de la aplicación.
const delLanzador = () =>
  path.join(
    process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local/share'),
    'icons/hicolor/scalable/apps/com.yuanxrodry.ruster.svg',
  );
/// Avisa al escritorio de que hay iconos nuevos. La fecha de la carpeta es la que dice que han cambiado, pero GNOME no la mira
/// hasta que se mueve algo en la de aplicaciones: sin eso, con Ruster cerrado enseñaba el anterior hasta volver a entrar. Medido.
const avisaLanzador = (otra = true) => {
  try {
    const hicolor = path.join(delLanzador(), '../../..'),
      apps = path.join(hicolor, '../../applications'),
      aviso = path.join(apps, `.ruster-icono-${process.pid}`);
    fs.utimesSync(hicolor, new Date(), new Date());
    fs.mkdirSync(apps, { recursive: true });
    fs.writeFileSync(aviso, '');
    fs.rmSync(aviso, { force: true });
  } catch {} // Sin esas carpetas no hay nada que avisar.
  // Si la de aplicaciones no existía, GNOME tarda un momento en empezar a mirarla.
  if (otra) setTimeout(avisaLanzador, 2000, false);
};
/// Los accesos directos de Windows. Si falla, Ruster sigue con el icono de sus ventanas.
const accesos = () => {
  try {
    ponAccesos(cual() === SERIE ? null : archivo());
  } catch (e) {
    console.error('Icono de los accesos directos:', e.message);
  }
};
/// El Dock tiene su propia copia, y se le avisa cuando cambia. Con el de siempre no hace falta: es el del paquete.
const delDock = () => {
  const f = path.join(app.getPath('userData'), 'icono-dock.png');
  try {
    if (cual() === SERIE) {
      if (!fs.existsSync(f)) return;
      fs.rmSync(f);
    } else {
      const b = fs.readFileSync(archivo());
      if (fs.existsSync(f) && fs.readFileSync(f).equals(b)) return;
      fs.writeFileSync(f + '.tmp', b);
      fs.renameSync(f + '.tmp', f);
    }
    require('electron').systemPreferences.postNotification('com.yuanxrodry.ruster.icono', {}, true);
  } catch (e) {
    console.error('Icono del Dock:', e.message);
  }
};
/// Se cambia al momento. Con Ruster cerrado lo guardan los accesos directos en Windows y la carpeta de iconos del usuario
/// en Linux, que manda sobre la del sistema. En Mac lo pinta el Dock con packaging/dock-tile.c, que lee la copia de delDock.
function pon(i) {
  D.datos().icono = i;
  D.guardar();
  const c = cual(),
    im = nativeImage.createFromPath(deVentana());
  if (MAC) {
    app.dock?.setIcon(im);
    if (!P.actual()) delDock();
  } else for (const w of BrowserWindow.getAllWindows()) w.setIcon(im);
  // Lo que se ve con Ruster cerrado es del principal. El lanzador de un perfil usa el icono que se acaba de dejar en su carpeta.
  if (P.actual()) return;
  if (WINDOWS) accesos();
  if (!LINUX) return;
  const f = delLanzador();
  if (c === SERIE) {
    fs.rmSync(f, { force: true });
    return avisaLanzador();
  }
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(
    f + '.tmp',
    c === 'mio'
      ? `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="256" viewBox="0 0 256 256"><image width="256" height="256" xlink:href="${url(mio())}"/></svg>`
      : fs.readFileSync(suyo(c, 'svg')),
  );
  fs.renameSync(f + '.tmp', f);
  avisaLanzador();
}
/// Una imagen del usuario: se recorta en cuadrado por el centro.
async function elige(w) {
  const r = await dialog.showOpenDialog(w, {
    title: t('iconos.eligeImagen'),
    properties: ['openFile'],
    filters: [{ name: t('iconos.imagenes'), extensions: ['png', 'jpg', 'jpeg'] }],
  });
  return r.canceled ? '' : usa(r.filePaths[0]);
}
function usa(f) {
  let im = nativeImage.createFromPath(f);
  if (im.isEmpty()) return t('iconos.noSeLee');
  const { width: a, height: b } = im.getSize(),
    l = Math.min(a, b);
  im = im
    .crop({ x: (a - l) >> 1, y: (b - l) >> 1, width: l, height: l })
    .resize({ width: 256, height: 256, quality: 'best' });
  fs.writeFileSync(mio(), im.toPNG());
  pon('mio');
  return '';
}
module.exports = {
  lista,
  pon,
  elige,
  usa,
  archivo,
  deVentana,
  valido: i => i === 'mio' || (!!NOMBRES[+i] && /^\d+$/.test(i)),
  aplica: () => {
    if (P.actual() && !web) {
      if (MAC) app.dock?.setIcon(nativeImage.createFromPath(deVentana()));
      try {
        I.ponLanzador(P.actual(), archivo());
      } catch (e) {
        console.error('Lanzador del perfil:', e.message);
      }
      return;
    }
    if (MAC && cual() !== SERIE) app.dock?.setIcon(nativeImage.createFromPath(archivo()));
    if (MAC && !web) delDock();
    // Al instalar otra versión, los accesos directos vuelven a ser los de serie. Se mira después de abrir, para no retrasarlo.
    // Y al cerrar, por si se ha anclado mientras estaba abierto: Windows le pone el del programa.
    if (WINDOWS && !web) {
      setTimeout(accesos, 1500);
      app.on('will-quit', accesos);
    }
    // Con el identificador anterior, el icono elegido se guardó con otro nombre.
    if (LINUX && cual() !== SERIE && !fs.existsSync(delLanzador())) pon(cual());
  },
};
