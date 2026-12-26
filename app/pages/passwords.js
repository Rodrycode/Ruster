// ruster://claves/
pagina(async () => {
  const d = await di('claves');
  return [
    !d.posible
      ? nada('Este equipo no tiene un llavero donde cifrarlas, así que Ruster no guarda contraseñas.')
      : [
          el(
            'div',
            { style: 'margin-bottom:16px' },
            bot('Importar de otro navegador (CSV)…', async () => {
              avisa(await di('claves-trae'));
              ver();
            }),
          ),
          d.lista.length
            ? el(
                'section',
                {},
                d.lista.map(k =>
                  fila(
                    txt(k.o.replace(/^https?:\/\//, ''), k.u || '(sin usuario)'),
                    quita('Copiar', async () => {
                      if (await di('clave-copia', k)) avisa('Copiada');
                    }),
                    quita('Borrar', async () => {
                      await di('clave-quita', k);
                      ver();
                    }),
                  ),
                ),
              )
            : nada(
                'Cuando entres en una web, Ruster te ofrecerá guardar la contraseña. Quedan cifradas en el llavero de tu equipo.',
              ),
        ],
    d.nunca.length > 0 && [
      el('h2', { textContent: 'No preguntar en' }),
      el(
        'section',
        {},
        d.nunca.map(o =>
          fila(
            txt(o),
            quita('Volver a preguntar', async () => {
              await di('nunca-quita', o);
              ver();
            }),
          ),
        ),
      ),
    ],
  ].flat(2);
});
