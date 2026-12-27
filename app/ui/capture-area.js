// La capa para elegir el trozo de página que se captura.
const marco = document.getElementById('marco'),
  fin = x => ruster.di('recorta', x);
let de = null;
const caja = e => {
  const cabe = (n, tope) => Math.max(0, Math.min(tope, n)),
    [x, y] = [cabe(e.clientX, innerWidth), cabe(e.clientY, innerHeight)];
  return { x: Math.min(de.x, x), y: Math.min(de.y, y), w: Math.abs(x - de.x), h: Math.abs(y - de.y) };
};
addEventListener('pointerdown', e => {
  if (e.button) return fin(null);
  de = { x: e.clientX, y: e.clientY };
  document.body.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', e => {
  if (!de) return;
  const { x, y, w, h } = caja(e);
  document.body.classList.add('va');
  marco.hidden = false;
  Object.assign(marco.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
});
addEventListener('pointerup', e => {
  if (!de) return;
  const c = caja(e);
  de = null;
  // Un clic sin arrastrar no elige nada.
  if (c.w > 4 && c.h > 4) return fin(c);
  document.body.classList.remove('va');
  marco.hidden = true;
});
addEventListener('pointercancel', () => fin(null));
addEventListener('keydown', e => {
  if (e.key === 'Escape') fin(null);
  if (e.key === 'Enter') fin({ x: 0, y: 0, w: innerWidth, h: innerHeight });
});
addEventListener('contextmenu', e => e.preventDefault());
