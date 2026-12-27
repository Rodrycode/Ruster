// Marcadores, contraseñas y certificados de otros sitios.
seccion('importar', t('importar.titulo'), d => {
  return el(
    'section',
    {},
    d.ruster &&
      fila(
        txt(t('importar.marcadoresAnterior'), t('importar.marcadoresAnteriorNota')),
        bot(t('importar.traer'), async () => avisa(await di('favoritos-ruster'))),
      ),
    fila(
      txt(t('importar.marcadores')),
      bot(t('importar.importar'), async () => avisa(await di('favoritos-trae'))),
    ),
    fila(
      txt(t('importar.claves')),
      bot(t('importar.importar'), async () => avisa(await di('claves-trae'))),
    ),
    fila(
      txt(t('importar.certificado'), d.linux ? t('importar.certificadoLinux') : t('importar.certificadoSistema'), 1),
      d.linux && bot(t('importar.instalar'), async () => avisa(await di('certificado'))),
    ),
  );
});
