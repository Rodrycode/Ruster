'use strict';
// En Windows, el icono elegido también con Ruster cerrado: se pone en los accesos directos que ya tenga.
const { app, nativeImage, shell } = require('electron'),
  crypto = require('crypto'),
  fs = require('fs'),
  path = require('path');
const TAMANOS = [256, 128, 64, 48, 32, 24, 16],
  NOMBRE = /^icono-[0-9a-f]{10}\.ico$/;
const datos = () => app.getPath('userData'),
  igual = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase(),
  nuestro = f => NOMBRE.test(path.basename(f)) && igual(path.dirname(f), datos());
/// Un .ico con todos los tamaños, cada uno en PNG: Windows los lee así desde Vista.
function ico(im) {
  const fotos = TAMANOS.map(n => im.resize({ width: n, height: n, quality: 'best' }).toPNG()),
    cabeza = Buffer.alloc(6 + 16 * fotos.length);
  cabeza.writeUInt16LE(1, 2);
  cabeza.writeUInt16LE(fotos.length, 4);
  let sitio = cabeza.length;
  fotos.forEach((b, i) => {
    const o = 6 + 16 * i;
    cabeza[o] = cabeza[o + 1] = TAMANOS[i] % 256; // El 256 se escribe como 0.
    cabeza.writeUInt16LE(1, o + 4);
    cabeza.writeUInt16LE(32, o + 6);
    cabeza.writeUInt32LE(b.length, o + 8);
    cabeza.writeUInt32LE(sitio, o + 12);
    sitio += b.length;
  });
  return Buffer.concat([cabeza, ...fotos]);
}
const lee = d => {
  try {
    return fs.readdirSync(d, { withFileTypes: true });
  } catch {
    return [];
  }
};
/// Los de Ruster en el escritorio, el menú Inicio y la barra de tareas. Se conocen por el programa que abren, no por el nombre.
/// Se dejan los de una web aparte, como WhatsApp, y los que tengan un icono puesto a mano.
function accesos() {
  const ms = path.join(app.getPath('appData'), 'Microsoft'),
    fijados = path.join(ms, 'Internet Explorer/Quick Launch/User Pinned'),
    sueltos = path.join(fijados, 'ImplicitAppShortcuts');
  return [
    app.getPath('desktop'),
    path.join(ms, 'Windows/Start Menu/Programs'),
    path.join(fijados, 'TaskBar'),
    path.join(fijados, 'StartMenu'),
    ...lee(sueltos).map(e => path.join(sueltos, e.name)),
  ]
    .flatMap(d =>
      lee(d)
        .filter(e => e.isFile() && /\.lnk$/i.test(e.name))
        .map(e => path.join(d, e.name)),
    )
    .flatMap(f => {
      try {
        const { target, args = '', icon = '' } = shell.readShortcutLink(f);
        if (!target || !igual(target, process.execPath) || /(^|[\s"])--app=/.test(args)) return [];
        return !icon || igual(icon, process.execPath) || nuestro(icon) ? [{ f, icon }] : [];
      } catch {
        return []; // No se puede leer: no es de Ruster o está estropeado.
      }
    });
}
/// Con una imagen, la pone; sin ella, vuelve el icono del programa. Solo escribe lo que haga falta.
function ponAccesos(foto) {
  if (!app.isPackaged) return; // En desarrollo, el programa es el de Electron.
  let icon = process.execPath;
  if (foto) {
    // El nombre sale de la imagen: Windows recuerda los iconos por su ruta y con la misma enseñaría el anterior.
    const huella = crypto.createHash('sha256').update(fs.readFileSync(foto)).digest('hex').slice(0, 10);
    icon = path.join(datos(), `icono-${huella}.ico`);
    if (!fs.existsSync(icon)) {
      const im = nativeImage.createFromPath(foto);
      if (im.isEmpty()) return;
      fs.writeFileSync(icon + '.tmp', ico(im));
      fs.renameSync(icon + '.tmp', icon);
    }
  }
  let bien = true;
  for (const a of accesos())
    if (foto ? !a.icon || !igual(a.icon, icon) : nuestro(a.icon))
      bien = shell.writeShortcutLink(a.f, 'update', { target: process.execPath, icon, iconIndex: 0 }) && bien;
  // Los de antes, solo cuando ya no los usa ningún acceso directo.
  if (bien)
    for (const e of lee(datos()))
      if (NOMBRE.test(e.name) && e.name !== path.basename(icon)) fs.rmSync(path.join(datos(), e.name), { force: true });
}
module.exports = { ico, ponAccesos };
