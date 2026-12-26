'use strict';
// La descarga avanzada: enseña los vídeos y músicas de la página para elegir cuáles bajar.
const AV = require('./media-finder'),
  B = require('./media-download'),
  D = require('../storage/data'),
  G = require('./downloads');
/// Busca en la página y va enseñando lo que encuentra: primero lo que se ve en ella y luego lo que saque yt-dlp.
async function avanzada(v) {
  const p = v.actual;
  if (!p || !B.posible() || !D.origen(p.url)) return;
  const u = p.url,
    l = [],
    x = { lista: l, u, p };
  v.busqueda?.corta?.();
  v.busqueda = x;
  v.abre('avanzada', { lista: [], buscando: true });
  const vale = () =>
    !v.w.isDestroyed() && v.busqueda === x && v.abierto?.tipo === 'avanzada' && v.actual === p && p.url === u;
  const pinta = buscando => {
    if (vale()) {
      v.abierto.datos = { lista: AV.paraVer(l), buscando };
      v.muestra();
    }
  };
  const y = AV.deYtdlp(u, v.tor ? require('../network/tor').direccion() : !!v.privada);
  x.corta = y.corta;
  for (const z of await AV.deLaPagina(p).catch(() => [])) AV.suma(l, z);
  pinta(true);
  for (const z of await y.promesa) AV.suma(l, z);
  pinta(false);
}
/// Del panel solo llegan números de fila y formato; las direcciones son las que encontró Ruster.
function bajaElegidos(v, x) {
  const b = v.busqueda,
    m = Math.max(0, x?.calidad | 0),
    k = [128, 192, 256, 320].includes(x?.sonido) ? x.sonido : 320;
  if (!b || !B.posible() || !Array.isArray(x?.filas)) return;
  const ya = new Set(),
    l = [];
  for (const f of x.filas) {
    const z = b.lista[f?.i],
      mp3 = !!f?.mp3,
      id = f?.i + (mp3 ? 'a' : 'v');
    if (z && !ya.has(id)) {
      ya.add(id);
      l.push({
        ...z,
        nombre: z.nombre || AV.paraVer([z])[0].nombre,
        propio: !!z.nombre && !B.conocida(z.url),
        mp3,
        calidad: mp3 ? k : m,
      });
    }
  }
  b.corta?.();
  v.busqueda = null;
  v.cierraPanel();
  if (l.length) G.bajaVarias(v, l);
}
module.exports = { avanzada, bajaElegidos };
