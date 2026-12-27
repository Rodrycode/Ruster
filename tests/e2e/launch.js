// Arranca Ruster con datos aparte para Playwright. Nunca toca el llavero, el navegador por defecto ni las descargas del usuario.
const { app, clipboard, shell, dialog, nativeTheme } = require('electron'),
  D = process.env.DATA_DIR;
app.setPath('userData', D);
// Con «/» en Windows, Chromium corta todas las descargas.
app.setPath('downloads', require('path').join(D, 'bajadas'));
const R = (globalThis.R = { fuera: [], dialogos: [], consola: [], caidas: [], defecto: true });
app.isDefaultProtocolClient = () => R.defecto;
app.setAsDefaultProtocolClient = () => {
  R.puesto = true;
  return true;
};
for (const k of ['openExternal', 'openPath', 'showItemInFolder'])
  shell[k] = async x => {
    R.fuera.push([k, x]);
    return '';
  };
for (const k of ['showOpenDialog', 'showSaveDialog', 'showMessageBox'])
  dialog[k] = async (...a) => {
    R.dialogos.push([k, a.at(-1)?.title || a.at(-1)?.message || '']);
    return { canceled: true, filePaths: [], response: 0 };
  };
for (const k of ['showMessageBoxSync', 'showOpenDialogSync', 'showSaveDialogSync'])
  dialog[k] = (...a) => {
    R.dialogos.push([k, a.at(-1)?.message || '']);
    return k === 'showMessageBoxSync' ? 0 : undefined;
  };
// En Linux las pruebas tienen su propia pantalla, con su portapapeles. En Mac y Windows sería el del usuario: se pone otro que contesta
// como el del motor, con promesas.
if (process.platform !== 'linux') {
  let copiado = '';
  clipboard.readText = async () => copiado;
  clipboard.writeText = async t => void (copiado = t);
  clipboard.clear = async () => void (copiado = '');
}
// Como en una pantalla de mucha resolución.
if (process.env.SCALE) app.commandLine.appendSwitch('force-device-scale-factor', process.env.SCALE);
app.commandLine.appendSwitch(
  'host-resolver-rules',
  // RESOLVE: a qué puerto va cada nombre, para las pruebas que necesitan el 80 y el 443.
  (process.env.RESOLVE ? process.env.RESOLVE + ', ' : '') +
    'MAP *.test 127.0.0.1, MAP nohay.invalid ^NOTFOUND, MAP xvideos.com ^NOTFOUND, MAP *.xvideos.com ^NOTFOUND',
);
process.on('unhandledRejection', e => R.caidas.push('rechazo ' + (e?.stack || e)));
process.on('uncaughtException', e => R.caidas.push('excepción ' + (e?.stack || e)));
// Con qué tema se abre la primera ventana, antes de que la prueba ponga el suyo.
app.once('browser-window-created', (_, w) =>
  // El aviso sale desde dentro del constructor, aún sin su fondo.
  process.nextTick(() => (R.primera = [nativeTheme.themeSource, w.getBackgroundColor()])),
);
app.on('web-contents-created', (_, wc) => {
  wc.on('console-message', e => {
    if (/^(file|ruster):/.test(wc.getURL()) && e.level !== 'info')
      R.consola.push(`${e.level} ${e.message.slice(0, 200)} ${e.sourceId}:${e.lineNumber}`);
  });
  wc.on('render-process-gone', (_, d) => R.caidas.push('proceso ' + d.reason + ' ' + wc.getURL()));
});
// Lo que se lee antes de que Chromium esté listo tiene que estar ya guardado.
if (process.env.SAVED) require('fs').writeFileSync(require('path').join(D, 'datos.json'), process.env.SAVED);
// Las pruebas leen los textos en español, esté como esté el equipo. ALL_LANGUAGES=1 deja que Ruster elija, como en la primera vez.
if (process.env.ALL_LANGUAGES) require(process.env.APP + '/i18n').mandos.listo = true;
else {
  const f = require('path').join(D, 'idioma');
  if (!require('fs').existsSync(f)) require('fs').writeFileSync(f, 'es\n');
}
require(process.env.APP + '/main.js');
// Que ninguna prueba saque en la pantalla del usuario la pregunta de quién es.
require(process.env.APP + '/storage/owner.js').mandos.sistema = { hay: async () => false };
R.V = require(process.env.APP + '/windows/window.js');
R.D = require(process.env.APP + '/storage/data.js');
if (process.env.OPENS) {
  R.D.datos().formaAbrir = process.env.OPENS;
  const T = require(process.env.APP + '/network/tor.js');
  T.listo = async () => {}; // Sin conectar de verdad.
  T.cifrada = () => ''; // Las webs de prueba no tienen https.
}
if (process.env.TABS) R.D.datos().ladoPestanas = process.env.TABS;
R.C = require(process.env.APP + '/storage/columns.js');
R.H = require(process.env.APP + '/network/honest-sites.js');
/// Cierra una ventana como lo hace Ruster, pestaña a pestaña. Con destroy() y páginas cargando se caía el motor.
R.cierra = (...l) =>
  Promise.all(
    l.map(
      v =>
        v &&
        new Promise(s => {
          if (v.w.isDestroyed()) return s();
          v.w.once('closed', s);
          v.w.close();
          setTimeout(s, 5000);
        }),
    ),
  );
