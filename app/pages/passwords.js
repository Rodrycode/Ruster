// ruster://claves/
/// Las que han salido en una filtración. Va aparte para no esperar a la red al abrir la página.
const filtradas = d => {
  const caja = el('div', {}),
    mira = async () => {
      caja.replaceChildren(el('p', { className: 'nota', textContent: 'Comprobando…' }));
      const { lista, fallos } = await di('claves-filtradas');
      caja.replaceChildren(
        ...(lista.length
          ? [
              el('h2', { textContent: 'Cámbialas: han salido en filtraciones' }),
              el(
                'section',
                {},
                lista.map(k =>
                  fila(
                    txt(
                      k.o.replace(/^https?:\/\//, ''),
                      `${k.u || '(sin usuario)'} · vista ${k.veces.toLocaleString('es')} veces`,
                    ),
                    quita('Cambiarla', () => di('clave-cambia', k)),
                  ),
                ),
              ),
            ]
          : [
              el('p', {
                className: 'nota',
                textContent: fallos ? '' : 'Ninguna ha salido en una filtración conocida.',
              }),
            ]),
        fallos
          ? el('p', { className: 'nota', textContent: 'Alguna no se ha podido comprobar. Prueba más tarde.' })
          : '',
      );
    },
    b = el('input', {
      type: 'checkbox',
      className: 'i',
      checked: !!d.filtradas,
      ariaLabel: 'Avisar si una contraseña ha salido en una filtración',
      onchange: async () => {
        await di('ajuste', { k: 'filtradas', v: b.checked });
        ver();
      },
    });
  if (d.filtradas && d.lista.length) mira();
  return [
    el(
      'section',
      { style: 'margin-bottom:16px' },
      fila(
        txt(
          'Avisar si una contraseña ha salido en una filtración',
          'Pregunta a Have I Been Pwned sin mandarle la contraseña ni la web: solo un trozo de su huella',
          1,
        ),
        b,
      ),
    ),
    caja,
  ];
};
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
          d.lista.length > 0 && filtradas(d),
          d.lista.length > 0 && el('h2', { textContent: 'Guardadas' }),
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
