// Las listas del escudo, qué más quita y en qué webs se ha cambiado a mano.
seccion('escudo', 'Escudo', d => {
  const esc = [...d.sinEscudo.map(o => [o, 'Apagado']), ...d.conEscudo.map(o => [o, 'Encendido'])];
  return [
    d.listas &&
      el(
        'section',
        {},
        fila(
          txt(
            'Listas de bloqueo',
            d.listas.mirado
              ? `${d.listas.cuantas} listas${d.listas.deBrave ? ', las mismas que Brave trae de serie' : ''}. Revisadas el ${new Date(d.listas.mirado).toLocaleString('es', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}`
              : 'Las que venían con Ruster',
            1,
          ),
          bot('Actualizar ahora', async e => {
            e.target.disabled = true;
            e.target.textContent = 'Actualizando…';
            avisa(await di('listas-ya'));
            ver();
          }),
        ),
        int(d, 'listasSolas', 'Actualizarlas solas', 'Una vez al día, cuando no estés usando el navegador'),
        int(
          d,
          'sinCookies',
          'Quitar los avisos de cookies',
          'Como en Brave. Si una web se queda bloqueada, apaga el escudo en ella',
        ),
        int(
          d,
          'sinAnunciosMedios',
          'Spotify y Netflix sin anuncios',
          'Quita solo sus anuncios. Spotify lo prohíbe en sus condiciones y puede cerrar una cuenta gratuita por ello. Vale al recargar la página',
        ),
        int(
          d,
          'patrocinados',
          'Mostrar los resultados patrocinados',
          'Los anuncios de Google, Bing, DuckDuckGo y los demás buscadores. Apagado, se quitan',
        ),
      ),
    esc.length > 0 && [
      el('h2', { textContent: 'Escudo cambiado a mano' }),
      el(
        'section',
        {},
        esc.map(([o, t]) =>
          fila(
            txt(o.replace(/^https?:\/\//, ''), t),
            quita('Quitar', async () => {
              await di('escudo-quita', o);
              ver();
            }),
          ),
        ),
      ),
    ],
  ];
});
