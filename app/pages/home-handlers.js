'use strict';
// Lo que pide la página de inicio: sus columnas, lo que se hace en ellas y su aspecto. En una ventana privada no contesta a nada de esto.
const { dialog } = require('electron'),
  fs = require('fs');
const C = require('../storage/columns'),
  D = require('../storage/data'),
  K = require('../storage/clipboard'),
  V = require('../windows/window'),
  previa = require('../storage/previous-session');

/// Escrita a mano, sin https:// si se quiere. Una búsqueda no vale: aquí hace falta una dirección.
const direccion = t => {
  const s = String(t ?? '').trim(),
    u = D.direccion(s);
  return s && C.vale(u) && D.esDireccion(s) ? u : '';
};
const ORDENES = {
  columnas: x => ({
    columnas: C.todas(Math.min(1e4, Math.max(1, +x?.n || 200))),
    vista: C.vista(),
    colores: C.COLORES,
    deshacer: C.ultimo(),
  }),
  /// De las direcciones que se piden, el icono de las que lo tengan.
  'iconos-web': l =>
    Object.fromEntries(
      l
        .slice(0, 5000)
        .map(u => [u, V.iconoDe(String(u))])
        .filter(x => x[1]),
    ),
  'columna-crea': x => C.crea(x),
  'columna-ajusta': x => C.ajusta(x.id, x),
  'columnas-iguala': () => C.iguala(),
  'columna-mueve': x => C.mueve(x.id, x.antes),
  'columna-elimina': id => C.elimina(id),
  'columna-vacia': id => C.vacia(id),
  'columna-ocultas': id => C.ensenaOcultas(id),
  'pagina-pon': x => {
    const url = x.escrita ? direccion(x.url) : x.url;
    if (!url || !C.pon({ ...x, url })) return false;
    if (!V.iconoDe(url)) V.traeIconos(true);
    return true;
  },
  'pagina-quita': x => C.quita(x.url, x.c),
  'pagina-fija': x => C.fija(x.url, x.c, x.si),
  'pagina-titula': x => C.titula(x.url, x.titulo),
  'pagina-copia': u => K.escribe(u),
  'pagina-abre': ({ url, donde, marcador }, { v }) => {
    if (!C.vale(url)) return;
    // Pulsado en la columna Marcadores se abre como diga él, y nunca se baja de Tor.
    if (marcador) return void v.abreMarcador(url, donde);
    // Las de la lista de Acceso privado se abren en su ventana, se pida como se pida.
    if (donde === 'ventana') v.porLista(url) || new V.Ventana().nueva(url);
    else if (donde === 'pestana') v.porLista(url) || v.nueva(url, { delante: false, tras: v.actual });
    else v.ir(url);
  },
  'paginas-busca': q => C.busca(q),
  'inicio-vista': x => C.ponVista(x),
  deshacer: () => C.deshace(),
  'columnas-saca': async (_, { v }) => {
    const r = await dialog.showSaveDialog(v.w, { defaultPath: 'columnas-ruster.json' });
    if (!r.filePath) return;
    fs.writeFileSync(r.filePath, C.saca(), { mode: 0o600 });
    return 'Columnas guardadas en el archivo';
  },
  'columnas-trae': async (_, { v }) => {
    const r = await dialog.showOpenDialog(v.w, {
      title: 'Archivo de columnas',
      filters: [{ name: 'Columnas de Ruster', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (!r.filePaths[0]) return;
    const n = C.trae(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (n === null) return 'Ese archivo no es de columnas de Ruster';
    V.traeIconos(true);
    return n ? `Páginas añadidas: ${n}` : 'Columnas al día: no había páginas nuevas';
  },
};
module.exports = {
  // En una privada no se enseña nada de lo visitado ni de lo guardado.
  inicio: (_, { v }) => ({
    privada: !!v.privada,
    anterior: v.privada ? 0 : previa.cuantas(),
    buscador: v.tor ? 'DuckDuckGo' : D.datos().buscador,
    // Solo las usa la tradicional.
    recientes:
      v.privada || D.datos().tipoInicio !== 'tradicional'
        ? []
        : C.recientes().map(p => ({ ...p, icono: V.iconoDe(p.url) })),
  }),
  ...Object.fromEntries(Object.entries(ORDENES).map(([k, f]) => [k, (x, y) => (y.v.privada ? null : f(x, y))])),
};
