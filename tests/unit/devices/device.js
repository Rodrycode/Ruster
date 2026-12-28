// Un equipo entero para probar la sincronización: sus datos, su reloj y su Ruster, en un proceso aparte.
// Recibe código y contesta con lo que dé. `C`, columnas; `D`, datos; `S`, sincronizar.
const de = +process.env.RELOJ || 0,
  ahora = Date.now;
Date.now = () => ahora() + de;
const { app, carpeta } = require('../fake-electron.js');
const C = app('storage/columns.js'),
  D = app('storage/data.js'),
  S = app('sync/sync.js');
const enciende = () =>
  S.inicia({
    ajuste: (k, v) => {
      D.datos()[k] = v;
      D.guardar();
    },
  });
/// Lo que se ve, sin identificadores ni fechas: es lo que tiene que acabar igual en todos.
const ve = () =>
  C.todas()
    .filter(c => !c.auto)
    .map(({ nombre, color, orden, paginas }) => ({
      nombre,
      color,
      orden,
      paginas: paginas.map(({ url, titulo, fija, carpeta: k, soloIcono, modo }) =>
        [url, titulo, fija && 'fija', C.carpetas().find(x => x.id === k)?.nombre, soloIcono && 'solo', modo]
          .filter(Boolean)
          .join(' '),
      ),
    }));
const urls = () =>
  C.guardadas()
    .map(p => p.url.slice(8))
    .sort()
    .join(' ');
enciende();
const AsyncFunction = (async () => {}).constructor;
process.on('message', async ({ codigo, x }) => {
  try {
    const f = new AsyncFunction('C', 'D', 'S', 'x', 've', 'urls', 'carpeta', 'enciende', 'require', codigo);
    process.send({ r: await f(C, D, S, x, ve, urls, carpeta, enciende, require) });
  } catch (e) {
    process.send({ mal: e.stack });
  }
});
