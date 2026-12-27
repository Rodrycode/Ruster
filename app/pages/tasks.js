// ruster://tareas/ Las filas se reaprovechan: rehacerlas cada dos segundos cortaría los clics a medias.
const lista = el('section', { className: 'tareas' }),
  resumen = el('p', { className: 'resumen' }),
  hechas = new Map(),
  num = (n, d = 0) => n.toLocaleString('es', { maximumFractionDigits: d, minimumFractionDigits: d }),
  mem = b => (b >= 1024 ** 3 ? num(b / 1024 ** 3, 1) + ' GB' : num(b / 1024 ** 2) + ' MB'),
  cpu = c => num(c, c < 10 ? 1 : 0) + ' %';
let encima = false;
lista.onmouseenter = () => (encima = true);
lista.onmouseleave = () => (encima = false);
const cosa = p =>
  el(
    'div',
    { className: 'pes' },
    ico({ ...p, titulo: p.titulo || '?' }),
    txt(p.titulo, p.url),
    el('button', {
      className: 'q',
      textContent: 'Cerrar',
      title: `Cerrar «${p.titulo}»`,
      onclick: async e => {
        e.target.disabled = true;
        await di('tarea-cierra', p.id);
        mira();
      },
    }),
  );
function pon(f) {
  const llave =
    f.tipo === 'pestana' ? JSON.stringify(f.pestanas.map(p => [p.id, p.titulo, p.url, !!p.icono])) : f.titulo;
  let h = hechas.get(f.id);
  if (!h) {
    h = { m: el('b'), c: el('span'), que: el('div') };
    h.e = el('div', { className: 'f ' + f.tipo }, h.que, h.c, h.m);
    hechas.set(f.id, h);
  }
  if (h.llave !== llave) {
    h.llave = llave;
    h.que.replaceChildren(...(f.pestanas ? f.pestanas.map(cosa) : [txt(f.titulo)]));
  }
  h.m.textContent = mem(f.memoria);
  h.c.textContent = cpu(f.cpu);
  h.c.className = f.cpu >= 25 ? 'mucho' : '';
  return h.e;
}
async function mira() {
  const d = await di('tareas');
  if (!d) return;
  for (const [id, h] of hechas)
    if (!d.filas.some(f => f.id === id)) {
      h.e.remove();
      hechas.delete(id);
    }
  const l = d.filas.map(pon);
  // Con el ratón encima no se cambia el orden: se pulsaría «Cerrar» en otra.
  if (encima) lista.append(...l.filter(e => !e.isConnected));
  else l.forEach((e, i) => lista.children[i] !== e && lista.insertBefore(e, lista.children[i] || null));
  const n = d.dormidas.length;
  resumen.textContent = `Ruster usa ${mem(d.memoria)} de memoria y el ${cpu(d.cpu)} del procesador.${
    n ? ` ${n === 1 ? 'Hay una pestaña dormida, que no gasta' : `Hay ${n} pestañas dormidas, que no gastan`} nada.` : ''
  }`;
}
pagina(async () => {
  await mira();
  return [resumen, lista];
});
setInterval(() => document.visibilityState === 'visible' && mira(), 2000);
