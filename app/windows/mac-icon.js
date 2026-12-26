'use strict';
// En Mac, el icono elegido también con Ruster cerrado: se le pone a Ruster.app, como desde «Obtener información» en el Finder.
const { app } = require('electron'),
  { execFile } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const PONE = `function run([paquete, foto]) {
  ObjC.import('AppKit');
  const im = foto ? $.NSImage.alloc.initWithContentsOfFile(foto) : $();
  if (foto && !im.isValid) throw Error('imagen');
  if (!$.NSWorkspace.sharedWorkspace.setIconForFileOptions(im, paquete, 0)) throw Error('no se ha podido escribir');
}`;
const paquete = () => path.resolve(process.execPath, '../../..');
/// El Finder guarda el icono propio en este archivo, con un retorno de carro en el nombre.
const puesto = () => fs.existsSync(path.join(paquete(), 'Icon\r'));
let cola = Promise.resolve();
/// Con una imagen, la pone; sin ella, vuelve el icono del paquete. De una en una, para que quede la última elegida.
function ponPaquete(foto) {
  if (!app.isPackaged) return cola; // En desarrollo, la aplicación es la de Electron.
  return (cola = cola.then(
    () =>
      new Promise(z => {
        if (!foto && !puesto()) return z();
        execFile('/usr/bin/osascript', ['-l', 'JavaScript', '-e', PONE, paquete(), foto || ''], e => {
          if (e) console.error('Icono de Ruster.app:', e.message);
          z();
        });
      }),
  ));
}
module.exports = { ponPaquete, puesto };
