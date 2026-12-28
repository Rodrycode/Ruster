// Cómo arranca Ruster y qué se ve en la barra.
seccion('general', t('general.titulo'), d => {
  const ini = el('input', {
    type: 'text',
    value: d.inicio,
    placeholder: t('general.hueco'),
    ariaLabel: t('general.inicio'),
    style: 'width:240px',
    onchange: e => aj('inicio', e.target.value),
  });
  return el(
    'section',
    {},
    fila(
      txt(
        t('general.predeterminado'),
        d.predeterminado ? t('general.predeterminadoSi') : t('general.predeterminadoNo'),
        1,
      ),
      d.predeterminado
        ? bot(t('general.pollo'), () => di('pollo'))
        : bot(t('general.usarRuster'), async () => {
            await di('predeterminado');
            ver();
          }),
    ),
    fila(
      txt(t('general.alAbrir'), t('general.alAbrirNota'), 1),
      el(
        'select',
        { ariaLabel: t('general.alAbrir'), onchange: e => aj('formaAbrir', e.target.value) },
        [
          ['normal', t('general.ventanaNormal')],
          ['incognito', t('general.ventanaIncognito')],
          ['tor', t('general.ventanaTor')],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.formaAbrir })),
      ),
    ),
    filaIdioma(d),
    int(d, 'restaurar', t('general.restaurar'), t('general.restaurarNota')),
    fila(
      txt(t('general.nuevaPestana'), t('general.nuevaPestanaNota'), 1),
      el(
        'select',
        { ariaLabel: t('general.nuevaPestana'), onchange: e => aj('tipoInicio', e.target.value) },
        [
          ['avanzada', t('general.avanzada')],
          ['tradicional', t('general.tradicional')],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.tipoInicio })),
      ),
    ),
    fila(
      txt(t('general.dormir'), t('general.dormirNota'), 1),
      el(
        'select',
        { ariaLabel: t('general.dormir'), onchange: e => aj('dormir', +e.target.value) },
        [
          [0, t('general.nunca')],
          [30, t('general.a30')],
          [120, t('general.a120')],
          [720, t('general.a720')],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.dormir })),
      ),
    ),
    d.despiertas.map(w =>
      fila(
        txt(w, t('general.despierta')),
        quita(t('comun.quitar'), async () => {
          await di('despierta-quita', w);
          ver();
        }),
      ),
    ),
    fila(txt(t('general.inicio'), t('general.inicioNota'), 1), ini),
    int(d, 'barra', t('menu.barraMarcadores'), t('general.barraNota')),
    d.linux && int(d, 'claudeManda', t('general.claude'), t('general.claudeNota')),
  );
});
