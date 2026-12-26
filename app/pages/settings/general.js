// Cómo arranca Ruster y qué se ve en la barra.
seccion('general', 'General', d => {
  const ini = el('input', {
    type: 'text',
    value: d.inicio,
    placeholder: 'La de Ruster',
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
    fila(txt('Página de inicio'), ini),
    int(d, 'barra', 'Barra de marcadores'),
    d.linux &&
      int(
        d,
        'claudeManda',
        'Permitir que Claude use el navegador',
        'Solo si se lo pides, y nunca en ventanas privadas',
      ),
  );
});
