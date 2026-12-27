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
    fila(
      txt(
        'Al abrir Ruster, usar',
        'También para los enlaces de otras aplicaciones. De incógnito y con Tor no se vuelve a las pestañas de la última vez',
        1,
      ),
      el(
        'select',
        { ariaLabel: 'Al abrir Ruster, usar', onchange: e => aj('formaAbrir', e.target.value) },
        [
          ['normal', 'Ventana normal'],
          ['incognito', 'Ventana de incógnito'],
          ['tor', 'Ventana con Tor'],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.formaAbrir })),
      ),
    ),
    filaIdioma(d),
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
    fila(
      txt(
        'Dormir las pestañas que no uses',
        'Dejan de gastar memoria y vuelven donde estaban al entrar en ellas. No se duerme la que suena, está en una llamada, baja algo o tiene algo escrito',
        1,
      ),
      el(
        'select',
        { ariaLabel: 'Dormir las pestañas que no uses', onchange: e => aj('dormir', +e.target.value) },
        [
          [0, 'Nunca'],
          [30, 'A los 30 minutos'],
          [120, 'A las 2 horas'],
          [720, 'A las 12 horas'],
        ].map(([value, textContent]) => el('option', { value, textContent, selected: value === d.dormir })),
      ),
    ),
    d.despiertas.map(w =>
      fila(
        txt(w, 'Sus pestañas no se duermen'),
        quita('Quitar', async () => {
          await di('despierta-quita', w);
          ver();
        }),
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
