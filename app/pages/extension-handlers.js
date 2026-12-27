'use strict';
// Lo que pide ruster://extensiones/.
const { dialog } = require('electron');
const Z = require('../extensions/extensions'),
  D = require('../storage/data'),
  { t } = require('../i18n');
const normal = v => {
  if (v.privada || !Z.posible) throw Error('Aquí no');
};
module.exports = {
  extensiones: (_, { v }) => ({
    posible: Z.posible && !v.privada,
    lista: Z.posible && !v.privada ? Z.lista().map(Z.ficha) : [],
    miradas: D.datos().extensionesMiradas || 0,
  }),
  'extension-activa': (x, { v }) => {
    normal(v);
    return Z.activa(String(x.id), !!x.si);
  },
  'extension-fija': (x, { v }) => {
    normal(v);
    Z.fija(String(x.id), !!x.si);
  },
  'extension-quita': async (id, { v }) => {
    normal(v);
    if (!Z.busca(id) || !(await v.preguntaQuitar(id))) return false;
    await Z.quita(id);
    return true;
  },
  'extension-opciones': (id, { v, p }) => {
    normal(v);
    const u = Z.opciones(String(id));
    if (u) v.nueva(u, { tras: p });
  },
  'extension-sube': async (id, { v }) => {
    normal(v);
    const x = Z.busca(id);
    if (!x?.espera) return '';
    try {
      if (await Z.sube(x, true)) return t('extensiones.actualizada');
      return x.espera ? t('extensiones.otraMasNueva') : t('extensiones.noActualizada');
    } catch {
      return t('extensiones.noActualizada');
    }
  },
  'extensiones-al-dia': async (_, { v }) => {
    normal(v);
    try {
      const { puestas, esperan } = await Z.alDia(true);
      if (esperan) return t('extensiones.esperanPermiso');
      return puestas ? t('extensiones.actualizadas', { n: puestas }) : t('extensiones.alDia');
    } catch {
      return t('extensiones.sinTienda');
    }
  },
  'extension-carpeta': async (_, y) => {
    normal(y.v);
    const r = await dialog.showOpenDialog(y.v.w, {
      title: t('extensiones.tituloCarpeta'),
      properties: ['openDirectory'],
    });
    return r.filePaths[0] ? Z.deCarpeta(r.filePaths[0], y) : '';
  },
  tienda: (_, { v }) => {
    normal(v);
    v.nueva(Z.TIENDA + '/');
  },
};
