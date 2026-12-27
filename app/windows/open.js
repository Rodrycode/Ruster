'use strict';
// Abre lo que se le pide desde fuera: direcciones, archivos, torrents y los modos --incognito y --tor.
const { BrowserWindow } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  { pathToFileURL } = require('url');
const D = require('../storage/data'),
  G = require('../downloads/downloads'),
  O = require('../downloads/torrent'),
  V = require('./window'),
  web = require('./web-app');
const { INICIO, Ventana, ventanas } = V;
const enfocada = () => {
  const w = BrowserWindow.getFocusedWindow();
  return [...ventanas].find(v => v.w === w) || [...ventanas].filter(v => !v.privada && !v.emergente).at(-1);
};
const direcciones = a =>
  a
    .slice(1)
    .filter(
      x => /^(https?|file):/i.test(x) || O.esMagnet(x) || (/\.(html?|pdf|svg|torrent)$/i.test(x) && fs.existsSync(x)),
    )
    .map(x => (/^\w{2,}:|^magnet:/.test(x) ? x : pathToFileURL(path.resolve(x)).href));
/// Cómo se pide que se abra: `ruster`, `ruster --incognito` o `ruster --tor`, con una dirección detrás si se quiere.
const modo = a =>
  a.includes('--tor') ? 'tor' : a.some(x => x === '--incognito' || x === '--privada') ? 'incognito' : '';
/// La que el usuario ha elegido en Ajustes. Vacío, la normal.
const deSiempre = () => (web || D.datos().formaAbrir === 'normal' ? '' : D.datos().formaAbrir);
const abreModo = (m, l) => {
  const v = V.abreComo(
    l.find(u => !torrente(u)),
    m,
  );
  for (const u of l.filter(u => !torrente(u)).slice(1)) v.nueva(u);
  for (const u of l.filter(torrente)) dejaTorrent(v, u);
  v.w.focus();
  return v;
};
const torrente = u => O.esMagnet(u) || /^file:.*\.torrent$/i.test(u),
  dejaTorrent = (v, u) =>
    setTimeout(() => (O.esMagnet(u) ? G.torrent(v, u) : G.abreTorrent(v, require('url').fileURLToPath(u))), 700);
function abre(l) {
  const m = deSiempre();
  if (m) {
    // Si ya hay una ventana así, ahí. Una normal no vale, aunque esté delante.
    const v = [...ventanas].filter(x => x.privada && !x.emergente && x.tor === (m === 'tor')).at(-1);
    if (!v) return abreModo(m, l);
    for (const u of l) torrente(u) ? dejaTorrent(v, u) : v.nueva(u);
    if (v.w.isMinimized()) v.w.restore();
    v.w.focus();
    return v;
  }
  const tt = l.filter(torrente);
  l = l.filter(u => !torrente(u));
  if (web) {
    const y = [...ventanas][0];
    if (y) {
      if (y.w.isMinimized()) y.w.restore();
      y.w.focus();
      return y;
    }
    const n = new Ventana({ web });
    n.nueva(web.url);
    return n;
  }
  let v = enfocada();
  if (!v || v.privada || v.emergente) v = [...ventanas].find(x => !x.privada && !x.emergente) || new Ventana();
  if (!l.length && !v.pestanas.length) v.nueva(D.datos().inicio || INICIO);
  for (const u of l) v.nueva(u);
  for (const u of tt) dejaTorrent(v, u);
  if (v.w.isMinimized()) v.w.restore();
  v.w.focus();
  return v;
}
module.exports = { enfocada, direcciones, modo, abreModo, deSiempre, abre };
