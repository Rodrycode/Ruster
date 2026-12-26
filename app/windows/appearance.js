'use strict';
// El icono de Ruster: uno de los que trae o una imagen del usuario.
const { app, nativeImage, dialog, BrowserWindow } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  D = require('../storage/data');
const NOMBRES = [
    'El de siempre',
    'Planeta con carácter',
    'La R con sombrero',
    'Incógnito de noche',
    'Planeta con anillo',
    'El gallo con gafas',
    'El gallo negro, rojo y oro',
    'Mundo en las gafas',
    'R de cinta',
    'Escudo',
    'Neón',
  ],
  SERIE = '2';
const LINUX = process.platform === 'linux',
  mio = () => path.join(app.getPath('userData'), 'icono-mio.png'),
  suyo = (i, e) => path.join(__dirname, '../icons', i + '.' + e);
const cual = () => {
  const i = D.datos().icono;
  return i === 'mio' && fs.existsSync(mio()) ? 'mio' : NOMBRES[+i] && /^\d+$/.test(i) ? i : SERIE;
};
const archivo = (i = cual()) => (i === 'mio' ? mio() : suyo(i, 'png'));
const url = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
const lista = () => ({
  cual: cual(),
  lista: [
    ...[SERIE, ...NOMBRES.keys()]
      .map(String)
      .filter((x, n, l) => l.indexOf(x) === n)
      .map(i => ({ id: i, nombre: NOMBRES[i], foto: url(suyo(i, 'png')) })),
    ...(fs.existsSync(mio()) ? [{ id: 'mio', nombre: 'El tuyo', foto: url(mio()) }] : []),
  ],
});
/// El icono que manda en el lanzador de Linux: lleva el identificador de la aplicación.
const delLanzador = () =>
  path.join(
    process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local/share'),
    'icons/hicolor/scalable/apps/com.yuanxrodry.ruster.svg',
  );
/// En Windows y Mac se cambia al momento. En Linux el lanzador lee el icono de la carpeta del usuario, que manda sobre la del sistema.
function pon(i) {
  D.datos().icono = i;
  D.guardar();
  const c = cual(),
    im = nativeImage.createFromPath(archivo(c));
  if (process.platform === 'darwin') app.dock?.setIcon(im);
  else for (const w of BrowserWindow.getAllWindows()) w.setIcon(im);
  if (!LINUX) return;
  const f = delLanzador();
  if (c === SERIE) return fs.rmSync(f, { force: true });
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(
    f + '.tmp',
    c === 'mio'
      ? `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="256" height="256" viewBox="0 0 256 256"><image width="256" height="256" xlink:href="${url(mio())}"/></svg>`
      : fs.readFileSync(suyo(c, 'svg')),
  );
  fs.renameSync(f + '.tmp', f);
}
/// Una imagen del usuario: se recorta en cuadrado por el centro.
async function elige(w) {
  const r = await dialog.showOpenDialog(w, {
    title: 'Elige una imagen',
    properties: ['openFile'],
    filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg'] }],
  });
  return r.canceled ? '' : usa(r.filePaths[0]);
}
function usa(f) {
  let im = nativeImage.createFromPath(f);
  if (im.isEmpty()) return 'Esa imagen no se puede leer. Prueba con un PNG o un JPG';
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
  valido: i => i === 'mio' || (!!NOMBRES[+i] && /^\d+$/.test(i)),
  aplica: () => {
    if (process.platform === 'darwin' && cual() !== SERIE) app.dock?.setIcon(nativeImage.createFromPath(archivo()));
    // Con el identificador anterior, el icono elegido se guardó con otro nombre.
    if (LINUX && cual() !== SERIE && !fs.existsSync(delLanzador())) pon(cual());
  },
};
