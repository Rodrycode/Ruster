'use strict';
// El vídeo flotante. Cada marco de la página cuenta qué vídeo tiene (inject/floating.js), y aquí se elige cuál sacar.
const { ipcMain } = require('electron');
const U = require('../language/subtitles'),
  { deWC } = require('./shared'),
  { t } = require('../i18n');

const clave = f => `${f.processId} ${f.routingId}`;
/// Los marcos de la pestaña que tienen vídeo, solo los que siguen en la página.
function marcos(p) {
  const wc = p?.vista?.webContents;
  if (!p?.videos?.size || !wc || wc.isDestroyed()) return [];
  return wc.mainFrame.framesInSubtree
    .map(f => ({ f, ...p.videos.get(clave(f)) }))
    .filter(x => x.area || x.flota)
    .sort((a, b) => b.area - a.area);
}
const manda = (f, o) => {
  try {
    f.send('video', o);
  } catch {} // Se ha ido mientras tanto.
};
/// Algo ha empezado o ha parado: que cada marco mire otra vez.
function mira(p) {
  const wc = p.vista?.webContents;
  if (wc && !wc.isDestroyed()) for (const f of wc.mainFrame.framesInSubtree) manda(f, 'mira');
}
/// «flota», si ya está fuera; «si», si hay alguno que sacar.
const estado = p => {
  const l = marcos(p);
  return l.some(x => x.flota) ? 'flota' : l.length ? 'si' : '';
};
/// Chromium solo lo permite detrás de un gesto en ese marco. El de verdad ha sido en la barra o en el menú de Ruster.
const saca = (f, cual) =>
  f.executeJavaScript('0', true).then(
    () => manda(f, cual),
    () => {},
  );
/// Lo saca o, si ya está fuera, lo devuelve a la página.
function cambia(p) {
  const l = marcos(p),
    fuera = l.find(x => x.flota);
  if (fuera) manda(fuera.f, 'vuelve');
  else if (l[0]) saca(l[0].f, 'mayor');
}
/// El que había debajo del puntero al pulsar con el botón derecho. Vale para un solo menú.
function debajo(p) {
  const f = p?.videoDebajo;
  if (p) p.videoDebajo = null;
  return f ? () => saca(f, 'bajo') : null;
}
ipcMain.on('video', (e, x) => {
  const y = deWC.get(e.sender),
    f = e.senderFrame;
  if (!y?.p || !f) return;
  if (x.mal) return y.v.avisa(t('video.noDeja'));
  if ('bajo' in x) return void (y.p.videoDebajo = x.bajo ? f : null);
  (y.p.videos ||= new Map()).set(clave(f), { area: +x.area || 0, flota: !!x.flota, drm: !!x.drm });
  U.mira(y.p);
  y.v.pinta();
});
module.exports = { cambia, debajo, estado, mira };
