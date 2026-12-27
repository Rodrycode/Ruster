'use strict';
// Lo que pide Ajustes > Perfiles, y lo que este perfil contesta a los demás.
const { dialog } = require('electron');
const C = require('./channel'),
  I = require('./badge'),
  P = require('./profiles'),
  S = require('../windows/shared');
const icono = () => require('../windows/appearance').archivo();
/// Desde que hay más de uno, tienen que poder encontrarse.
function escucha() {
  const G = require('../downloads/downloads'),
    N = require('../updates/updates');
  C.escucha({
    estado: () => ({
      privadas: [...S.ventanas].filter(v => v.privada).length,
      bajando: G.bajadas.filter(b => b.estado === 'progressing').length,
    }),
    cierra: ({ version }) => {
      // Se contesta antes de empezar a cerrar.
      setTimeout(() => (version ? N.cierraPorOtro(String(version), S.Ventana.salir) : S.Ventana.salir()), 50);
      return { va: true };
    },
  });
}
/// Al arrancar. Sin perfiles no hace nada.
function inicia() {
  P.limpia();
  if (!P.hay()) return;
  escucha();
  P.usado();
  P.abrePendientes();
}
const lanzador = id => {
  try {
    I.ponLanzador(id, icono());
  } catch (e) {
    console.error('Lanzador del perfil:', e.message);
  }
};
const ordenes = {
  perfiles: () => ({ lista: P.todos(), enlaces: P.enlaces(), colores: P.COLORES, caben: P.todos().length <= P.TOPE }),
  /// Lo crea y lo abre. Devuelve qué está mal, o nada.
  'perfil-crea': x => {
    if (!String(x?.nombre || '').trim()) return 'Escribe un nombre';
    const id = P.crea(x);
    if (!id) return 'No caben más perfiles';
    escucha();
    lanzador(id);
    P.lanza(id);
    S.todas();
    return '';
  },
  'perfil-cambia': x => {
    const id = P.deNombre(x?.id);
    if (id === null || !P.viste(id, x)) return;
    lanzador(id);
    S.todas();
    if (id === P.actual())
      for (const v of S.ventanas) if (!v.web) v.w.setIcon?.(require('../windows/appearance').deVentana());
  },
  'perfil-abre': x => {
    const id = P.deNombre(x);
    if (id !== null && id !== P.actual()) P.lanza(id);
  },
  'perfil-enlaces': x => P.ponEnlaces(String(x)),
  /// Pregunta, lo cierra si está abierto y lo borra. Dice cómo ha ido.
  'perfil-borra': async (x, { v }) => {
    const id = P.deNombre(x);
    if (!id || id === P.actual()) return '';
    const { nombre } = P.datosDe(id),
      { response } = await dialog.showMessageBox(v.w, {
        type: 'warning',
        message: `¿Borrar el perfil «${nombre}»?`,
        detail:
          'Se borran de este equipo su historial, sus marcadores y columnas, sus contraseñas y passkeys, sus extensiones, sus ajustes y las sesiones que tenga iniciadas. No se puede recuperar.\n\nSi está abierto, se cierra. Lo que haya descargado se queda.',
        buttons: ['Borrar', 'Cancelar'],
        defaultId: 1,
        cancelId: 1,
      });
    if (response || !P.existe(id)) return '';
    if ((await C.cierra([id])).length) return `«${nombre}» sigue abierto. Ciérralo y vuelve a intentarlo`;
    try {
      P.borra(id);
      I.quitaLanzador(id);
    } catch (e) {
      console.error('Borrar el perfil:', e.message);
      return 'No se ha podido borrar. Prueba dentro de un momento';
    }
    S.todas();
    return 'Perfil borrado';
  },
};
module.exports = { inicia, ordenes };
