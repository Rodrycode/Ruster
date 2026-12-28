'use strict';
// Cómo se distinguen los perfiles fuera de Ruster: el icono de sus ventanas, con un punto de su color, y su entrada en el menú del sistema.
const { app, nativeImage } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  P = require('./profiles'),
  { t } = require('../i18n');
/// Pinta un redondel del color, con su borde blanco, en la esquina de abajo. `b`: los puntos de la imagen, de cuatro en cuatro.
function pinta(b, lado, color) {
  const r = lado * 0.2,
    c = lado - r - lado * 0.03,
    borde = lado * 0.035,
    n = parseInt(color.slice(1), 16),
    tono = [n & 255, (n >> 8) & 255, n >> 16];
  for (let y = Math.floor(c - r - 1); y < lado; y++)
    for (let x = Math.floor(c - r - 1); x < lado; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c),
        fuera = Math.min(1, Math.max(0, r - d + 0.5)),
        dentro = Math.min(1, Math.max(0, r - borde - d + 0.5)),
        i = (y * lado + x) * 4;
      if (!fuera) continue;
      for (let k = 0; k < 3; k++)
        b[i + k] = Math.round(b[i + k] * (1 - fuera) + (255 * (1 - dentro) + tono[k] * dentro) * fuera);
      b[i + 3] = Math.round(b[i + 3] * (1 - fuera) + 255 * fuera);
    }
  return b;
}
const LADO = 256;
function con(archivo, color) {
  const im = nativeImage.createFromPath(archivo).resize({ width: LADO, height: LADO, quality: 'best' });
  return nativeImage.createFromBitmap(pinta(im.toBitmap(), LADO, color), { width: LADO, height: LADO });
}
/// El icono de un perfil, en su carpeta. `de`: el que haya elegido en Ajustes.
const icono = id => path.join(P.carpeta(id), 'icono-perfil.png');
function hazIcono(id, de) {
  const f = icono(id);
  fs.writeFileSync(f + '.tmp', con(de, P.datosDe(id).color).toPNG());
  fs.renameSync(f + '.tmp', f);
  return f;
}

/// En Linux el nombre y el icono de una ventana salen de su lanzador: cada perfil tiene el suyo, y así también se puede anclar.
const lanzador = id =>
  path.join(
    process.env.XDG_DATA_HOME || path.join(app.getPath('home'), '.local/share'),
    'applications',
    P.nombreDeApp(id) + '.desktop',
  );
const ORDEN = '/usr/bin/ruster';
// Sin traducir: las claves del lanzador.
const texto = (id, orden = ORDEN) => `[Desktop Entry]
Type=Application
Name=Ruster (${P.datosDe(id).nombre.replace(/\\/g, '\\\\')})
Comment=${t('perfiles.lanzador')}
Exec=${orden} --perfil=${id} %U
Icon=${icono(id)}
Terminal=false
Categories=Network;WebBrowser;
StartupNotify=true
StartupWMClass=${P.nombreDeApp(id)}
`;
/// Al crear un perfil o cambiarlo. Desde el código no se toca el menú del sistema.
function ponLanzador(id, de) {
  if (!id) return;
  hazIcono(id, de);
  if (process.platform !== 'linux' || !app.isPackaged) return;
  const f = lanzador(id);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f + '.tmp', texto(id));
  fs.renameSync(f + '.tmp', f);
}
const quitaLanzador = id => process.platform === 'linux' && fs.rmSync(lanzador(id), { force: true });
module.exports = { pinta, con, icono, hazIcono, texto, ponLanzador, quitaLanzador };
