// Cómo arranca Ruster y qué se ve en la barra.
seccion('general', 'General', d => {
  const ini = el('input', {
    type: 'text',
    value: d.inicio,
    placeholder: 'La de Ruster',
    ariaLabel: 'Página de inicio',
    style: 'width:240px',
    onchange: e => aj('inicio', e.target.value),
  });
  return el(
    'section',
    {},
    fila(
      txt(
        'Navegador predeterminado',
        d.predeterminado
          ? 'Los enlaces de otras aplicaciones se abren en Ruster'
          : 'Ahora los enlaces se abren en otro navegador',
        1,
      ),
      d.predeterminado
        ? bot('Saludar al pollo', () => di('pollo'))
        : bot('Usar Ruster', async () => {
            await di('predeterminado');
            ver();
          }),
    ),
    int(d, 'restaurar', 'Seguir donde lo dejé', 'Al abrir, vuelve a las pestañas de la última vez'),
    fila(
      txt(
        'Página de nueva pestaña',
        'Avanzada: tus columnas de historial, marcadores y lo que añadas. Tradicional: el buscador y las últimas páginas',
        1,
      ),
      el(
        'select',
        { ariaLabel: 'Página de nueva pestaña', onchange: e => aj('tipoInicio', e.target.value) },
        [
          ['avanzada', 'Avanzada'],
          ['tradicional', 'Tradicional'],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.tipoInicio })),
      ),
    ),
    fila(txt('Página de inicio', 'La dirección que se abre al empezar y con el botón de la casa', 1), ini),
    int(d, 'barra', 'Barra de marcadores', 'Sale cuando hay algún marcador'),
    d.linux &&
      int(
        d,
        'claudeManda',
        'Permitir que Claude use el navegador',
        'Solo si se lo pides, y nunca en ventanas privadas',
      ),
  );
});
