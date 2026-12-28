// Traducir y los subtítulos: qué se ha elegido, qué se ha bajado y borrarlo.
seccion('idiomas', t('idiomas.titulo'), () => {
  const megas = n => t.numero(n / 1e6, { maximumFractionDigits: 1 }) + ' MB',
    e = el('div'),
    pinta = async () => {
      const x = await di('idiomas');
      if (!x.posible)
        return e.replaceChildren(
          el('section', {}, fila(txt(t('idiomas.traducirYSubtitulos'), t('idiomas.noWindows7')))),
        );
      const quien = (tipo, l) =>
        l.map(o =>
          fila(
            txt(o.nombre, o.que === 'siempre' ? t('idiomas.siempre') : t('idiomas.nunca'), 1),
            quita(t('comun.quitar'), async () => {
              await di('idioma-elige', { t: tipo, k: o.k });
              pinta();
            }),
          ),
        );
      const elegidos = [...quien('idiomas', x.idiomas), ...quien('webs', x.webs)];
      e.replaceChildren(
        el(
          'section',
          {},
          fila(
            txt(t('idiomas.ofrecer'), t('idiomas.ofrecerNota'), 1),
            el('input', {
              type: 'checkbox',
              className: 'i',
              checked: x.ofrece,
              ariaLabel: t('idiomas.ofrecer'),
              onchange: v => aj('ofreceTraducir', v.target.checked),
            }),
          ),
          ...elegidos,
        ),
        el(
          'section',
          {},
          fila(txt(t('idiomas.bajado'), x.piezas.length ? '' : t('idiomas.nadaBajado'))),
          ...x.piezas.map(p =>
            fila(
              txt(p.nombre, megas(p.tam), 1),
              bot(t('comun.borrar'), async () => {
                await di('idioma-borra', p.k);
                pinta();
              }),
            ),
          ),
        ),
      );
    };
  pinta();
  return e;
});
