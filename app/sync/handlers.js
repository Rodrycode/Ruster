'use strict';
// Lo que pide Ajustes > Sincronizar. La carpeta se elige siempre con la ventana del sistema: la página no puede dar una ruta.
const { dialog, shell } = require('electron'),
  path = require('path');
const K = require('../storage/clipboard'),
  S = require('./sync'),
  V = require('../windows/window'),
  { t } = require('../i18n');
const elige = async (v, title) =>
  (await dialog.showOpenDialog(v.w, { title, properties: ['openDirectory', 'createDirectory'] })).filePaths[0];
const pregunta = async (v, message, detail, ...buttons) => {
  const cancelId = buttons.length,
    { response } = await dialog.showMessageBox(v.w, {
      type: 'warning',
      message,
      detail,
      buttons: [...buttons, t('comun.cancelar')],
      defaultId: cancelId,
      cancelId,
    });
  return response < cancelId ? response + 1 : 0;
};
const ordenes = {
  sincro: () => S.ficha(),
  /// Los tres devuelven { mal } o, si hay una frase que apuntar, { frase }. Nada si se cancela.
  'sincro-activa': async (_, { v }) => {
    const d = await elige(v, t('sincro.elegir'));
    if (!d) return null;
    const mal = await S.activa(d);
    return mal ? { mal } : { frase: S.frase() };
  },
  'sincro-une': async (frase, { v }) => {
    const d = await elige(v, t('sincro.elegirMisma'));
    if (!d) return null;
    const mal = await S.une(d, frase);
    return mal ? { mal } : { bien: true };
  },
  'sincro-cambia-frase': async (_, { v }) => {
    const si =
      S.activo() && (await pregunta(v, t('sincro.cambiarFrase'), t('sincro.cambiarFraseNota'), t('comun.cambiar')));
    return si ? { frase: await S.cambiaFrase() } : null;
  },
  'sincro-pon-frase': async f => (S.activo() ? S.ponFrase(f) : ''),
  'sincro-frase': () => (S.activo() ? S.frase() : ''),
  'sincro-copia': async () => {
    if (!S.activo()) return;
    const f = S.frase();
    await K.escribe(f);
    setTimeout(() => K.borra(f), 60000);
  },
  'sincro-ya': () => S.sincroniza(true),
  'sincro-nombre': n => S.activo() && S.ponNombre(n),
  'sincro-historial': si => S.activo() && S.ponHistorial(si === true),
  'sincro-carpeta': () => S.activo() && shell.openPath(path.dirname(S.ficha().carpeta)),
  'sincro-quita': async (id, { v }) => {
    const e = S.activo() && S.ficha().equipos.find(x => x.id === id);
    if (!e) return null;
    const r = await pregunta(
      v,
      t('comun.quitarEso', { nombre: e.nombre || t('sincro.desconocido') }),
      t('sincro.quitarNota'),
      t('sincro.quitarYCambiar'),
      t('sincro.soloQuitar'),
    );
    if (!r) return null;
    await S.quitaEquipo(id);
    return r === 1 ? { frase: await S.cambiaFrase() } : { bien: true };
  },
  'sincro-apaga': async (_, { v }) => {
    if (await pregunta(v, t('sincro.dejarPregunta'), t('sincro.dejarNota'), t('sincro.dejarSi'))) await S.apaga();
  },
  'sincro-olvida': () => S.olvidaBorrado(),
  'sincro-vuelve': async (cual, { v }) => {
    const antes = cual === 'antes';
    if (!antes && cual !== 'borrado') return;
    const si = await pregunta(
      v,
      antes ? t('sincro.volverPregunta') : t('sincro.recuperarPregunta'),
      antes ? t('sincro.volverNota') : t('sincro.recuperarNota'),
      antes ? t('comun.volver') : t('sincro.recuperar'),
    );
    if (si) await S.vuelve(cual);
  },
};
function inicia() {
  S.inicia({
    ajuste: (k, v) => require('../pages/handlers').ajuste(k, v),
    alJuntar: () => V.traeIconos(true),
  });
}
module.exports = { inicia, ordenes };
