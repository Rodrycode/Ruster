// Marcadores, contraseñas y certificados de otros sitios.
seccion('importar', 'Traer mis cosas', d => {
  return el(
    'section',
    {},
    d.ruster &&
      fila(
        txt('Marcadores del Ruster anterior', 'No cambia nada en el otro'),
        bot('Traer', async () => avisa(await di('favoritos-ruster'))),
      ),
    fila(
      txt('Marcadores de otro navegador'),
      bot('Importar…', async () => avisa(await di('favoritos-trae'))),
    ),
    fila(
      txt('Contraseñas de otro navegador'),
      bot('Importar…', async () => avisa(await di('claves-trae'))),
    ),
    fila(
      txt(
        'Certificado digital',
        d.linux ? 'Para entrar en webs oficiales' : 'Instálalo en el sistema con doble clic: Ruster usa los del equipo',
        1,
      ),
      d.linux && bot('Instalar…', async () => avisa(await di('certificado'))),
    ),
  );
});
