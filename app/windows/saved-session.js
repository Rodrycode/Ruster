'use strict';
// Las ventanas abiertas y sus pestañas, para «Seguir donde lo dejé». Las privadas, nunca.
const { screen } = require('electron');
const D = require('../storage/data'),
  S = require('./shared');
let quieta = false;
/// Una ventana, con lo que hace falta para volver a ponerla igual.
function apunta(v) {
  const l = v.pestanas.filter(p => D.origen(p.url) && !D.reservada(p.url)),
    b = v.w.getNormalBounds();
  return {
    ancho: b.width,
    alto: b.height,
    x: b.x,
    y: b.y,
    maximizada: v.w.isMaximized(),
    actual: Math.max(0, l.indexOf(v.actual)),
    grupos: v.grupos.filter(g => l.some(p => p.grupo === g.id)).map(g => ({ ...g })),
    pestanas: l.map(({ par, ...p }, i) => ({
      url: p.url,
      titulo: p.titulo,
      ...(p.fijada ? { fijada: true } : {}),
      ...(p.grupo ? { grupo: p.grupo } : {}),
      ...(par ? { par: { id: par.id, lado: par.l.indexOf(l[i]), parte: par.parte } } : {}),
    })),
  };
}
function guardaSesion() {
  if (quieta) return;
  const vivas = [...S.ventanas].filter(v => !v.privada && !v.emergente && !v.cerrando && !v.w.isDestroyed());
  if (!vivas.length) return;
  D.datos().sesion = vivas.map(apunta).filter(v => v.pestanas.length);
  D.guardar();
}
/// Al salir se cierran una a una: lo que cuenta es lo que había antes de empezar. Si alguna se queda, se sigue apuntando.
function congela(si) {
  if (si && !quieta) guardaSesion();
  quieta = si;
}
/// Dónde estaba, si esa pantalla sigue ahí: que se vea al menos un trozo de la barra, para poder moverla.
function sitio({ x, y, ancho, alto }) {
  if (![x, y, ancho, alto].every(Number.isFinite)) return {};
  const cabe = screen.getAllDisplays().some(({ workArea: a }) => {
    const w = Math.min(x + ancho, a.x + a.width) - Math.max(x, a.x);
    return w >= 120 && y >= a.y - 20 && y <= a.y + a.height - 60;
  });
  return { ancho, alto, ...(cabe ? { x, y } : {}) };
}
/// Vuelve a poner esas ventanas. Solo se carga la pestaña que se veía en cada una. La primera puede ir en `v`, si se da.
function abreSesion(l, v) {
  const r = [];
  for (const x of l) {
    const n = v || new S.Ventana({ ...sitio(x), maximizada: !!x.maximizada });
    v = null;
    n.grupos.push(...(x.grupos || []).map(g => ({ ...g })));
    const p = x.pestanas.map(y =>
      n.nueva(y.url, {
        delante: false,
        dormida: true,
        callada: true,
        titulo: y.titulo,
        fijada: y.fijada,
        grupo: y.grupo,
      }),
    );
    require('./split-view').empareja(x.pestanas, p);
    n.ordena();
    if (x.actual !== -1) n.elige(p[x.actual] || p[0]);
    r.push(n);
  }
  return r;
}
module.exports = { guardaSesion, congela, abreSesion, sitio };
