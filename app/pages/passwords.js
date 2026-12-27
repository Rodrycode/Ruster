// ruster://claves/
const cambiaPin = () => {
  const c = t => el('input', { type: 'password', placeholder: t, ariaLabel: t, autocomplete: 'off', maxLength: 128 }),
    [viejo, nuevo, otra] = [c('PIN de ahora'), c('PIN nuevo'), c('Otra vez')];
  return el(
    'form',
    {
      className: 'f pin',
      onsubmit: async e => {
        e.preventDefault();
        if (nuevo.value !== otra.value) return avisa('El PIN nuevo no coincide');
        const mal = await di('passkey-pin', { viejo: viejo.value, nuevo: nuevo.value });
        if (!mal) [viejo, nuevo, otra].forEach(x => (x.value = ''));
        avisa(mal || 'PIN cambiado');
      },
    },
    viejo,
    nuevo,
    otra,
    el('button', { className: 'b', textContent: 'Cambiar el PIN' }),
  );
};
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
    d.passkeys.length > 0 && [
      el('h2', { textContent: 'Passkeys de este equipo' }),
      el(
        'section',
        {},
        d.passkeys.map(k =>
          fila(
            txt(k.rp, k.usuario || k.nombre || '(sin usuario)'),
            quita('Borrar', async () => {
              if (await di('passkey-quita', k.id)) ver();
            }),
          ),
        ),
        cambiaPin(),
      ),
      el('small', {
        className: 'nota',
        textContent:
          'Solo están en este equipo, cifradas con tu PIN y con tu llavero. Ruster no las envía a ningún sitio.',
      }),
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
