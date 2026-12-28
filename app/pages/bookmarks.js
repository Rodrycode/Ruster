// ruster://favoritos/
const COMO = { '': t('marcadores.como.ventana'), incognito: t('comun.deIncognito'), tor: t('comun.conTor') };
/// Una casilla en lugar de lo que hubiera, para escribir un nombre. Intro lo da y Escape lo deja.
const escribe = (donde, valor, f) => {
  let ya;
  const q = el('input', { type: 'text', value: valor, maxLength: 60, ariaLabel: t('marcadores.nombreCarpeta') }),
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
          textContent: [f.soloIcono && t('marcadores.soloIcono'), f.modo && COMO[f.modo]].filter(Boolean).join(' · '),
        }),
      carpetas.length > 0 &&
        el(
          'select',
          {
            ariaLabel: t('marcadores.carpetaDe', { titulo: f.titulo }),
            onchange: e => {
              f.carpeta = e.target.value;
              pon();
            },
          },
          [{ id: '', nombre: t('marcadores.sinCarpeta') }, ...carpetas].map(k =>
            el('option', { value: k.id, textContent: k.nombre, selected: k.id === (f.carpeta || '') }),
          ),
        ),
      quita(t('marcadores.subir'), () => {
        if (i) {
          l.splice(l.indexOf(f), 1);
          l.splice(l.indexOf(suyas[i - 1]), 0, f);
          pon();
        }
      }),
      quita(t('comun.editar'), () => {
        const nombre = el('input', {
            type: 'text',
            value: f.soloIcono ? '' : f.titulo,
            placeholder: f.titulo,
            ariaLabel: t('marcadores.nombreVacio'),
            style: 'flex:1;min-width:120px',
          }),
          m = el(
            'select',
            { ariaLabel: t('marcadores.comoSeAbre') },
            Object.entries(COMO).map(([value, textContent]) =>
              el('option', { value, textContent, selected: value === (f.modo || '') }),
            ),
          ),
          u = el('input', { type: 'text', value: f.url, style: 'flex:2;min-width:160px' });
        r.replaceChildren(
          nombre,
          u,
          m,
          bot(t('comun.guardar'), () => {
            f.soloIcono = !nombre.value.trim();
            f.modo = m.value;
            f.titulo = nombre.value.trim() || f.titulo;
            f.url = u.value;
            pon();
          }),
        );
      }),
      quita(t('comun.quitar'), () => {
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
      bot(t('marcadores.nuevaCarpeta'), () => escribe(nueva, '', n => di('carpeta-crea', n))),
    ),
    sueltas = de('');
  return [
    el(
      'div',
      { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px' },
      nueva,
      bot(t('marcadores.importar'), async () => {
        avisa(await di('favoritos-trae'));
        ver();
      }),
      bot(t('marcadores.guardarArchivo'), async () => avisa(await di('favoritos-saca'))),
    ),
    carpetas.map(k => {
      const suyas = de(k.id),
        h = el(
          'h2',
          {},
          k.nombre,
          el('a', {
            textContent: t('comun.cambiarNombre'),
            onclick: () => escribe(h, k.nombre, nombre => di('carpeta-nombra', { id: k.id, nombre })),
          }),
          el('a', {
            textContent: t('marcadores.quitarCarpeta'),
            onclick: async () => {
              await di('carpeta-quita', k.id);
              ver();
            },
          }),
        );
      return [h, suyas.length ? el('section', {}, suyas.map(una)) : nada(t('marcadores.vacia'))];
    }),
    carpetas.length > 0 && sueltas.length > 0 && el('h2', { textContent: t('marcadores.sinCarpeta') }),
    sueltas.length > 0 && el('section', {}, sueltas.map(una)),
    !l.length && !carpetas.length && nada(t('marcadores.vacio')),
  ];
});
