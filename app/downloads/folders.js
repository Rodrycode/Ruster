'use strict';
// Dónde se guarda lo bajado y con qué se abre esa carpeta.
const { app, shell } = require('electron'),
  fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  { Ventana } = require('../windows/window'),
  { t } = require('../i18n');
const LINUX = process.platform === 'linux';
/// Lo bajado con Tor y lo bajado de incógnito pueden ir cada uno a su carpeta, si el usuario la ha puesto. `de`: la sesión privada, o nada.
const SUYA = { tor: 'carpetaTor', incognito: 'carpetaIncognito' };
Ventana.carpetaDescargas = de =>
  (de && D.datos()[SUYA[require('../network/tor').es(de) ? 'tor' : 'incognito']]) ||
  D.datos().carpeta ||
  app.getPath('downloads');
let gestores;
/// Los gestores de archivos instalados, para quien no quiera el del sistema. (Sin traducir: lo que se lee son sus .desktop.)
const GESTORES = () =>
  (gestores ||= !LINUX
    ? []
    : [
        ...new Map(
          [
            path.join(app.getPath('home'), '.local/share/applications'),
            '/usr/local/share/applications',
            '/usr/share/applications',
            '/var/lib/flatpak/exports/share/applications',
          ]
            .flatMap(c => {
              let l = [];
              try {
                l = fs.readdirSync(c);
              } catch {}
              return l
                .filter(f => f.endsWith('.desktop'))
                .map(f => {
                  try {
                    const texto = fs.readFileSync(path.join(c, f), 'utf8').split(/\n\[/)[0],
                      de = k => (new RegExp(`^${k}=(.*)$`, 'm').exec(texto) || [])[1] || '';
                    return /inode\/directory/.test(de('MimeType')) &&
                      (/FileManager/.test(de('Categories')) || /^(nemo|caja|thunar|pcmanfm)/i.test(f)) &&
                      de('NoDisplay') !== 'true' &&
                      de('Hidden') !== 'true'
                      ? [f, { id: f, nombre: de(`Name\\[${t.idioma}\\]`) || de('Name'), ruta: path.join(c, f) }]
                      : null;
                  } catch {
                    return null;
                  }
                })
                .filter(Boolean);
            })
            .reverse(),
        ).values(),
      ].sort((a, b) => t.compara(a.nombre, b.nombre)));
/// La carpeta de descargas, con el gestor elegido en Ajustes o, si no, con el del sistema.
function abreCarpeta(c = Ventana.carpetaDescargas(), archivo) {
  try {
    D.crea(c);
  } catch {}
  const g = GESTORES().find(x => x.id === D.datos().gestor);
  if (!g) return archivo ? shell.showItemInFolder(archivo) : shell.openPath(c);
  const h = require('child_process').spawn('gio', ['launch', g.ruta, c], { detached: true, stdio: 'ignore' });
  h.on('error', () => shell.openPath(c));
  h.on('exit', n => {
    if (n) shell.openPath(c);
  });
  h.unref();
}
module.exports = { SUYA, GESTORES, abreCarpeta };
