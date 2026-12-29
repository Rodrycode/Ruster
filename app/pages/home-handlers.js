'use strict';
// Lo que pide la página de inicio: sus columnas, lo que se hace en ellas y su aspecto. En una ventana privada no contesta a nada de esto.
const { dialog } = require('electron'),
  fs = require('fs');
const C = require('../storage/columns'),
  D = require('../storage/data'),
  K = require('../storage/clipboard'),
  V = require('../windows/window'),
  previa = require('../storage/previous-session'),
  { t } = require('../i18n');

/// Escrita a mano, sin https:// si se quiere. Una búsqueda no vale: aquí hace falta una dirección.
const direccion = escrita => {
  const s = String(escrita ?? '').trim(),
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
    // Las de Ajustes por web con su propia clase de ventana se abren en su ventana, se pida como se pida.
    if (donde === 'ventana') v.porLista(url) || new V.Ventana().nueva(url);
    else if (donde === 'pestana') v.porLista(url) || v.nueva(url, { delante: false, tras: v.actual });
    else v.ir(url);
  },
  'paginas-busca': q => C.busca(q),
  'inicio-vista': x => C.ponVista(x),
  deshacer: () => C.deshace(),
  'columnas-saca': async (_, { v }) => {
    const r = await dialog.showSaveDialog(v.w, { defaultPath: t('inicio.archivoColumnas') });
    if (!r.filePath) return;
    fs.writeFileSync(r.filePath, C.saca(), { mode: 0o600 });
    return t('inicio.columnasGuardadas');
  },
  'columnas-trae': async (_, { v }) => {
    const r = await dialog.showOpenDialog(v.w, {
      title: t('inicio.tituloArchivo'),
      filters: [{ name: t('inicio.columnasDeRuster'), extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (!r.filePaths[0]) return;
    const n = C.trae(fs.readFileSync(r.filePaths[0], 'utf8'));
    if (n === null) return t('inicio.noEsDeColumnas');
    V.traeIconos(true);
    return n ? t('inicio.paginasAnadidas', { n }) : t('inicio.columnasAlDia');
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
