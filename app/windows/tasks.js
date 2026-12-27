'use strict';
// Cuánta memoria y procesador gasta cada pestaña, las extensiones y el propio Ruster: ruster://tareas/.
const { app, webContents } = require('electron'),
  fs = require('fs');
const V = require('./window'),
  S = require('./shared');
/// En Linux y macOS, `workingSetSize` cuenta también lo que comparten todos: sumarlo daría varias veces lo que hay.
/// En Linux se le quita. En Windows ya viene lo propio.
function memoria({ pid, memory: m }) {
  if (m.privateBytes) return m.privateBytes * 1024;
  try {
    const [, rss, comun] = fs.readFileSync(`/proc/${pid}/statm`, 'utf8').split(' ').map(Number);
    return (rss - comun) * 4096;
  } catch {
    return m.workingSetSize * 1024;
  }
}
const pidDe = wc => {
  try {
    return wc.isDestroyed() ? 0 : wc.getOSProcessId();
  } catch {
    return 0;
  }
};
/// Los procesos de una página: el suyo y los de los marcos de otras webs.
const procesos = wc => {
  const l = new Set([pidDe(wc)]);
  try {
    for (const f of wc.mainFrame.framesInSubtree) l.add(f.osProcessId);
  } catch {}
  l.delete(0);
  return l;
};
const PROPIOS = { Browser: 'Ruster', GPU: 'Gráficos', Zygote: 'Arranque de procesos' };
const SERVICIOS = { 'network.mojom.NetworkService': 'Red', 'audio.mojom.AudioService': 'Sonido' };

/// Lo ve la ventana `v`: de las demás ventanas privadas solo se dice que hay pestañas, no cuáles.
function lista(v) {
  const m = new Map(app.getAppMetrics().map(x => [x.pid, x])),
    filas = new Map(),
    dormidas = [],
    coge = (f, pid) => {
      const x = m.get(pid);
      if (!x) return;
      m.delete(pid);
      f.memoria += memoria(x);
      f.cpu += x.cpu.percentCPUUsage;
    },
    fila = (id, tipo, mas) => {
      if (!filas.has(id)) filas.set(id, { id, tipo, memoria: 0, cpu: 0, ...mas });
      return filas.get(id);
    },
    abiertas = [];
  for (const y of S.ventanas)
    for (const p of y.pestanas) {
      const oculta = y !== v && y.privada,
        t = {
          id: p.id,
          titulo: oculta ? 'Pestaña de una ventana privada' : p.titulo || p.url,
          url: oculta ? '' : p.url,
          icono: oculta ? '' : V.iconoDe(p.url),
        };
      if (!p.vista) dormidas.push(t);
      else abiertas.push([p.vista.webContents, t]);
    }
  // Varias pestañas pueden ir en el mismo proceso: entonces van en la misma fila, porque no se sabe cuánto es de cada una.
  for (const [wc, t] of abiertas) {
    const pid = pidDe(wc),
      f = fila('p' + pid, 'pestana', { pestanas: [] });
    f.pestanas.push(t);
    coge(f, pid);
  }
  for (const [wc] of abiertas) for (const pid of procesos(wc)) coge(filas.get('p' + pidDe(wc)), pid);
  for (const wc of webContents.getAllWebContents()) {
    const pid = pidDe(wc);
    if (!m.has(pid)) continue;
    const ex = /^chrome-extension:/.test(wc.getURL());
    coge(
      ex ? fila('ex', 'extensiones', { titulo: 'Extensiones' }) : fila('ui', 'ruster', { titulo: 'Barra y paneles' }),
      pid,
    );
  }
  for (const [pid, x] of [...m])
    if (x.type === 'Tab') coge(fila('ex', 'extensiones', { titulo: 'Extensiones y páginas en espera' }), pid);
    else {
      const n = PROPIOS[x.type] || SERVICIOS[x.serviceName] || 'Otros servicios';
      coge(fila(n, 'ruster', { titulo: n }), pid);
    }
  const l = [...filas.values()].sort((a, b) => b.memoria - a.memoria);
  return { filas: l, dormidas, memoria: l.reduce((n, f) => n + f.memoria, 0), cpu: l.reduce((n, f) => n + f.cpu, 0) };
}
/// Con educación, por si la página tiene algo sin guardar. Si no contesta, eso no sirve: se corta su proceso.
async function cierra(id) {
  for (const y of S.ventanas)
    for (const p of y.pestanas)
      if (p.id === id) {
        const wc = p.vista?.webContents;
        if (wc && !wc.isDestroyed()) {
          const viva = await Promise.race([
            wc.mainFrame.executeJavaScript('1').then(
              () => true,
              () => true,
            ),
            new Promise(r => setTimeout(r, 1500)),
          ]);
          if (!viva && !wc.isDestroyed()) wc.forcefullyCrashRenderer();
        }
        return void (y.pestanas.includes(p) && y.cierra(p));
      }
}
module.exports = { lista, cierra };
