// ruster://favoritos/
const COMO = { '': 'Como la ventana', incognito: 'De incógnito', tor: 'Con Tor' };
/// Una casilla en lugar de lo que hubiera, para escribir un nombre. Intro lo da y Escape lo deja.
const escribe = (donde, valor, f) => {
  let ya;
  const q = el('input', { type: 'text', value: valor, maxLength: 60, ariaLabel: 'Nombre de la carpeta' }),
    fin = async si => {
      if (ya) return;
      ya = 1;
      if (si && q.value.trim() && q.value.trim() !== valor) await f(q.value);
      ver();
    };
  q.onkeydown = e => {
    if (e.key === 'Enter') fin(true);
    if (e.key === 'Escape') fin(false);
  };
  q.onblur = () => fin(true);
  donde.replaceChildren(q);
  q.focus();
  q.select();
};
pagina(async () => {
  const { lista: l, carpetas } = await di('favoritos'),
    pon = async () => {
      await di('favoritos-pon', l);
      ver();
    },
    de = id => l.filter(f => (f.carpeta || '') === id);
  const una = (f, i, suyas) => {
    const r = fila(
      ico(f),
      web(f),
      (f.soloIcono || f.modo) &&
        el('small', {
          className: 'como',
          textContent: [f.soloIcono && 'Solo icono', f.modo && COMO[f.modo]].filter(Boolean).join(' · '),
        }),
      carpetas.length > 0 &&
        el(
          'select',
          {
            ariaLabel: 'Carpeta de ' + f.titulo,
            onchange: e => {
              f.carpeta = e.target.value;
              pon();
            },
          },
          [{ id: '', nombre: 'Sin carpeta' }, ...carpetas].map(k =>
            el('option', { value: k.id, textContent: k.nombre, selected: k.id === (f.carpeta || '') }),
          ),
        ),
      quita('Subir', () => {
        if (i) {
          l.splice(l.indexOf(f), 1);
          l.splice(l.indexOf(suyas[i - 1]), 0, f);
          pon();
        }
      }),
      quita('Editar', () => {
        const t = el('input', {
            type: 'text',
            value: f.soloIcono ? '' : f.titulo,
            placeholder: f.titulo,
            ariaLabel: 'Nombre. Vacío, en la barra se ve solo el icono',
            style: 'flex:1;min-width:120px',
          }),
          m = el(
            'select',
            { ariaLabel: 'Cómo se abre' },
            Object.entries(COMO).map(([value, textContent]) =>
              el('option', { value, textContent, selected: value === (f.modo || '') }),
            ),
          ),
          u = el('input', { type: 'text', value: f.url, style: 'flex:2;min-width:160px' });
        r.replaceChildren(
          t,
          u,
          m,
          bot('Guardar', () => {
            f.soloIcono = !t.value.trim();
            f.modo = m.value;
            f.titulo = t.value.trim() || f.titulo;
            f.url = u.value;
            pon();
          }),
        );
      }),
      quita('Quitar', () => {
        l.splice(l.indexOf(f), 1);
        pon();
      }),
    );
    r.classList.add('mc');
    return r;
  };
  const nueva = el(
      'span',
      {},
      bot('Nueva carpeta…', () => escribe(nueva, '', n => di('carpeta-crea', n))),
    ),
    sueltas = de('');
  return [
    el(
      'div',
      { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px' },
      nueva,
      bot('Importar de otro navegador…', async () => {
        avisa(await di('favoritos-trae'));
        ver();
      }),
      bot('Guardar en un archivo…', async () => avisa(await di('favoritos-saca'))),
    ),
    carpetas.map(k => {
      const suyas = de(k.id),
        h = el(
          'h2',
          {},
          k.nombre,
          el('a', {
            textContent: 'Cambiar nombre',
            onclick: () => escribe(h, k.nombre, nombre => di('carpeta-nombra', { id: k.id, nombre })),
          }),
          el('a', {
            textContent: 'Quitar carpeta',
            onclick: async () => {
              await di('carpeta-quita', k.id);
              ver();
            },
          }),
        );
      return [h, suyas.length ? el('section', {}, suyas.map(una)) : nada('Vacía')];
    }),
    carpetas.length > 0 && sueltas.length > 0 && el('h2', { textContent: 'Sin carpeta' }),
    sueltas.length > 0 && el('section', {}, sueltas.map(una)),
    !l.length && !carpetas.length && nada('Pulsa la estrella de la barra y marca Marcadores para tener aquí una web'),
  ];
});
