'use strict';
// Lo que pide Ajustes > Sincronizar. La carpeta se elige siempre con la ventana del sistema: la página no puede dar una ruta.
const { dialog, shell } = require('electron'),
  path = require('path');
const K = require('../storage/clipboard'),
  S = require('./sync'),
  V = require('../windows/window');
const elige = async (v, title) =>
  (await dialog.showOpenDialog(v.w, { title, properties: ['openDirectory', 'createDirectory'] })).filePaths[0];
const pregunta = async (v, message, detail, ...buttons) => {
  const cancelId = buttons.length,
    { response } = await dialog.showMessageBox(v.w, {
      type: 'warning',
      message,
      detail,
      buttons: [...buttons, 'Cancelar'],
      defaultId: cancelId,
      cancelId,
    });
  return response < cancelId ? response + 1 : 0;
};
const ordenes = {
  sincro: () => S.ficha(),
  /// Los tres devuelven { mal } o, si hay una frase que apuntar, { frase }. Nada si se cancela.
  'sincro-activa': async (_, { v }) => {
    const d = await elige(v, 'Carpeta que se ve desde todos tus equipos');
    if (!d) return null;
    const mal = await S.activa(d);
    return mal ? { mal } : { frase: S.frase() };
  },
  'sincro-une': async (frase, { v }) => {
    const d = await elige(v, 'La misma carpeta que en el otro equipo');
    if (!d) return null;
    const mal = await S.une(d, frase);
    return mal ? { mal } : { bien: true };
  },
  'sincro-cambia-frase': async (_, { v }) => {
    const si =
      S.activo() &&
      (await pregunta(
        v,
        '¿Cambiar la frase?',
        'Los demás equipos dejan de sincronizar hasta que escribas en ellos la nueva. Lo que ya tengan se queda en ellos.',
        'Cambiar',
      ));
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
      `¿Quitar «${e.nombre || 'Equipo desconocido'}»?`,
      'Lo que ya tenía copiado se queda en él. Si sigue encendido y conoce la frase, puede volver a entrar: si lo has perdido o ya no es tuyo, cambia también la frase y escribe la nueva en los demás.',
      'Quitar y cambiar la frase',
      'Solo quitar',
    );
    if (!r) return null;
    await S.quitaEquipo(id);
    return r === 1 ? { frase: await S.cambiaFrase() } : { bien: true };
  },
  'sincro-apaga': async (_, { v }) => {
    if (
      await pregunta(
        v,
        '¿Dejar de sincronizar este equipo?',
        'Tus columnas, marcadores y ajustes se quedan como están, y los demás equipos siguen igual. Se borra de la carpeta el archivo de este equipo.',
        'Dejar de sincronizar',
      )
    )
      await S.apaga();
  },
  'sincro-olvida': () => S.olvidaBorrado(),
  'sincro-vuelve': async (cual, { v }) => {
    const antes = cual === 'antes';
    if (!antes && cual !== 'borrado') return;
    const si = await pregunta(
      v,
      antes ? '¿Volver a como estaba antes de sincronizar?' : '¿Recuperar lo que se quitó?',
      antes
        ? 'Las columnas, los marcadores y los ajustes vuelven a ser los de aquel día: lo que hayas añadido después se pierde en este equipo. Se deja de sincronizar aquí, y los demás no cambian.'
        : 'Las páginas que quitó otro equipo vuelven a su columna o a su carpeta, en todos. Lo que hayas añadido o cambiado después se queda.',
      antes ? 'Volver' : 'Recuperar',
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
