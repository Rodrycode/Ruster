'use strict';
// Los iconos de las webs: bajarlos, recordarlos y dárselos a las pestañas, a la barra y a las columnas.
const { session } = require('electron'),
  fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  C = require('../storage/columns'),
  { inicios, todas } = require('./shared');
const iconos = new Map();
// Los iconos de las páginas guardadas, las más visitadas y las últimas webs del historial se guardan, para que ni la barra, ni el inicio, ni las sugerencias salgan sin ellos al abrir.
const archivoIconos = () => path.join(D.carpeta(), 'iconos.json'),
  guardados = {};
let relojIconos;
const iconoDe = u => iconos.get(D.origen(u)) || guardados[D.huesped(u)]?.d || '';
function recuerda(o, d) {
  iconos.set(o, d);
  const h = D.huesped(o);
  if (guardados[h]?.d === d || d.length > 80000) return;
  guardados[h] = { d, t: Date.now() };
  relojIconos ||= setTimeout(guardaIconos, 3000);
}
function guardaIconos() {
  relojIconos = null;
  const s = new Set([
    ...C.todas(300)
      .flatMap(c => c.paginas)
      .map(p => D.huesped(p.url)),
    ...D.ultimasWebs(400),
  ]);
  try {
    fs.writeFileSync(
      archivoIconos() + '.tmp',
      JSON.stringify(Object.fromEntries(Object.entries(guardados).filter(([h]) => s.has(h)))),
      { mode: 0o600 },
    );
    fs.renameSync(archivoIconos() + '.tmp', archivoIconos());
  } catch (e) {
    console.error('Iconos:', e.message);
  }
}
/// Al borrar el historial solo quedan los de las páginas guardadas.
function olvidaIconos() {
  const s = new Set(C.guardadas().map(f => D.huesped(f.url)));
  for (const h in guardados) if (!s.has(h)) delete guardados[h];
  iconos.clear();
  guardaIconos();
}
const pidiendo = new Set();
/// El que venía en el archivo de favoritos.
const ponIcono = (u, d) => {
  const o = D.origen(u);
  if (o && !iconoDe(o)) recuerda(o, d);
};
/// Al arrancar se leen los guardados, y a las páginas guardadas que no tengan se les pide el suyo una vez al día como mucho.
/// Recién importados se piden todos en el momento y varios a la vez, para que salgan con su color sin tener que entrar en cada web.
async function traeIconos(ya) {
  if (!ya)
    try {
      Object.assign(guardados, JSON.parse(fs.readFileSync(archivoIconos(), 'utf8')));
    } catch {}
  if (Object.keys(guardados).some(h => D.reservada('https://' + h))) guardaIconos();
  todas();
  const s = session.defaultSession;
  const deTor = C.deTor();
  const cola = [
    ...new Set(
      C.guardadas()
        .map(f => D.origen(f.url))
        .filter(Boolean),
    ),
  ].filter(
    o =>
      !deTor.has(o) &&
      !iconoDe(o) &&
      !pidiendo.has(o) &&
      (ya || Date.now() - (guardados[D.huesped(o)]?.t || 0) > 864e5),
  );
  cola.forEach(o => pidiendo.add(o));
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let o; (o = cola.shift());)
        await uno(o)
          .catch(() => {})
          .finally(() => pidiendo.delete(o));
    }),
  );
  async function uno(o) {
    const h = D.huesped(o);
    let l = [];
    try {
      const r = await s.fetch(o + '/', { signal: AbortSignal.timeout(8000), credentials: 'omit' }),
        t = (await r.text()).slice(0, 300000);
      l = [...t.matchAll(/<link\b[^>]*>/gi)]
        .map(x => x[0])
        .filter(x => /rel\s*=\s*["']?[^"'>]*\bicon\b/i.test(x))
        .map(x => (/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(x) || []).slice(1).find(Boolean))
        .filter(Boolean)
        .map(x => new URL(x.replace(/&amp;/g, '&'), r.url || o).href);
    } catch {}
    if (await icono([...l.slice(0, 2), o + '/favicon.ico'], s, o)) {
      todas();
      inicios();
    } else {
      guardados[h] = { d: '', t: Date.now() };
      relojIconos ||= setTimeout(guardaIconos, 3000);
    }
  }
}

/// El icono se baja con la sesión de su pestaña, para no mezclar la privada con la normal.
async function icono(l, ses, o) {
  for (const u of l.slice(0, 3)) {
    if (u.startsWith('data:image/')) return u.length < 60000 ? u : '';
    if (iconos.has(u)) {
      if (o && ses === session.defaultSession) recuerda(o, iconos.get(u));
      return iconos.get(u);
    }
    try {
      const r = await ses.fetch(u, { signal: AbortSignal.timeout(8000) }),
        t = (r.headers.get('content-type') || '').split(';')[0],
        b = Buffer.from(await r.arrayBuffer());
      if (
        !r.ok ||
        b.length > 300000 ||
        !b.length ||
        !(t.startsWith('image/') || (/\.ico$/.test(new URL(u).pathname) && !t.startsWith('text/')))
      )
        continue;
      const d = `data:${t.startsWith('image/') ? t : 'image/x-icon'};base64,` + b.toString('base64');
      if (iconos.size > 600) iconos.clear();
      if (ses === session.defaultSession) {
        iconos.set(u, d);
        if (o) recuerda(o, d);
      }
      return d;
    } catch {}
  }
  return '';
}
module.exports = { icono, iconoDe, traeIconos, ponIcono, olvidaIconos };
