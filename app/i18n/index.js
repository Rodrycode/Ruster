'use strict';
// En qué idioma habla Ruster, y sus textos. Para añadir otro: su archivo aquí al lado, apuntarlo en IDIOMAS y no borrar su paquete de Chromium
// en los instaladores (packaging/linux.sh, windows.sh y mac.py).
const { app, ipcMain } = require('electron'),
  fs = require('fs'),
  path = require('path');
/// Cada uno, con su propio nombre.
const IDIOMAS = { es: 'Español', en: 'English' },
  /// El que sale cuando el equipo no está en ninguno de ellos.
  SIN_EL_SUYO = 'en';
const mandos = {
  /// Apagado mientras queden textos por pasar: Ruster habla siempre en español y no se ofrece otro. Es lo único que hay que cambiar.
  listo: false,
};
const lee = id => JSON.parse(fs.readFileSync(path.join(__dirname, id + '.json'), 'utf8')),
  t = require('./t')();
/// Lo que se manda a la barra, al panel y a las páginas de Ruster.
let paquete;
/// `sistema`: la lista del equipo, por orden. El locale es el del equipo si es del mismo idioma: en Londres, las fechas de allí.
function pon(idioma, sistema = []) {
  const locale = sistema.find(x => x.split('-')[0] === idioma) || idioma;
  // Lo que falte en otro idioma sale en español.
  paquete = { idioma, locale, textos: idioma === 'es' ? lee('es') : { ...lee('es'), ...lee(idioma) } };
  t.pon(paquete);
}
/// El primero de la lista del sistema que Ruster tenga.
const elige = sistema =>
  sistema.map(x => x.toLowerCase().split(/[-_]/)[0]).find(x => Object.hasOwn(IDIOMAS, x)) || SIN_EL_SUYO;

// Se guarda en su propio archivo, junto a datos.json y con una sola palabra. Así se lee antes que nada, vale también para WhatsApp aparte,
// que tiene otra carpeta, y lo puede leer el lanzador de Linux.
const archivo = d => path.join(d, 'idioma');
function guardado(d) {
  try {
    const x = fs.readFileSync(archivo(d), 'utf8').trim();
    return Object.hasOwn(IDIOMAS, x) ? x : '';
  } catch {
    return '';
  }
}
function guarda(idioma, d = carpeta) {
  if (!Object.hasOwn(IDIOMAS, idioma)) return false;
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(archivo(d) + '.tmp', idioma + '\n', { mode: 0o600 });
  fs.renameSync(archivo(d) + '.tmp', archivo(d));
  return true;
}
/// Quien ya usaba Ruster, también el de WebKit, sigue en español.
const yaEstaba = d =>
  fs.existsSync(path.join(d, 'datos.json')) ||
  (process.platform === 'linux' && fs.existsSync(path.join(app.getPath('home'), '.local/share/ruster/datos.json')));

let carpeta;
/// Lo primero al abrir, antes de que Chromium lea en qué idioma está y de que otro archivo pida un texto. Devuelve el idioma para Chromium.
function arranca() {
  carpeta = app.getPath('userData');
  ipcMain.on('textos', e => {
    // Solo a la interfaz, que se carga de un archivo.
    e.returnValue = e.senderFrame?.url.startsWith('file:') || e.sender.getURL().startsWith('file:') ? paquete : null;
  });
  if (!mandos.listo) {
    pon('es');
    return 'es';
  }
  const sistema = app.getPreferredSystemLanguages();
  let idioma = guardado(carpeta);
  if (!idioma) {
    idioma = yaEstaba(carpeta) ? 'es' : elige(sistema);
    try {
      guarda(idioma);
    } catch (e) {
      console.error('Idioma:', e.message);
    }
  }
  pon(idioma, sistema);
  return t.locale;
}
pon('es'); // Hasta que se arranque, y en las pruebas.
module.exports = {
  IDIOMAS,
  arranca,
  elige,
  guarda,
  guardado: () => guardado(carpeta),
  mandos,
  paquete: () => paquete,
  pon,
  t,
};
