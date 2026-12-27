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
/// Una contraseña a la vista se esconde sola.
const A_LA_VISTA = 30000;
/// El formulario de añadir o, con `k`, de editar. `p`: la que tiene, si ya se ha comprobado quién es.
const formulario = (k, p, acaba) => {
  const campo = (t, ph, value = '') =>
      el('input', { type: 'text', placeholder: ph, ariaLabel: t, value, spellcheck: false, autocomplete: 'off' }),
    w = campo('Web', 'ejemplo.com', k?.o),
    u = campo('Usuario', 'usuario o correo', k?.u),
    c = Object.assign(campo('Contraseña', 'contraseña', p), { type: 'password' }),
    mal = el('small', { role: 'status', className: 'largo' });
  let reloj;
  const ensena = si => {
      clearTimeout(reloj);
      c.type = si ? 'text' : 'password';
      ojo.textContent = si ? 'Ocultar' : 'Ver';
      if (si) reloj = setTimeout(() => ensena(false), A_LA_VISTA);
    },
    ojo = quita('Ver', () => ensena(c.type === 'password'));
  ojo.type = 'button';
  setTimeout(() => (k ? c : w).focus(), 30);
  return el(
    'form',
    {
      className: 'edita',
      oninput: () => (mal.textContent = ''),
      onsubmit: async e => {
        e.preventDefault();
        const r = await di('clave-pon', { de: k && { o: k.o, u: k.u }, o: w.value, u: u.value, p: c.value });
        if (r === null) return;
        if (r) return void (mal.textContent = r);
        await acaba();
        avisa('Contraseña guardada');
      },
    },
    el('div', { className: 'campos' }, w, u, c, ojo),
    mal,
    el(
      'div',
      { className: 'acc' },
      el('button', { className: 'b', textContent: 'Guardar' }),
      Object.assign(
        bot('Generar una segura', async () => {
          c.value = await di('clave-genera');
          ensena(true);
        }),
        { type: 'button' },
      ),
      Object.assign(bot('Cancelar', acaba), { type: 'button' }),
    ),
  );
};
/// Una guardada. La página no tiene la contraseña hasta que se pide, y Ruster comprueba antes quién la pide.
const guardada = k => {
  const quien = k.u || '(sin usuario)',
    t = txt(k.o.replace(/^https?:\/\//, ''), quien),
    s = t.querySelector('small'),
    f = fila(t);
  let reloj;
  const tapa = () => {
      clearTimeout(reloj);
      s.textContent = quien;
      s.className = '';
      ojo.textContent = 'Ver';
    },
    ojo = quita('Ver', async () => {
      if (ojo.textContent !== 'Ver') return tapa();
      const p = await di('clave-ver', k);
      if (p === null) return;
      s.textContent = `${quien} · ${p}`;
      s.className = 'largo';
      ojo.textContent = 'Ocultar';
      reloj = setTimeout(tapa, A_LA_VISTA);
    });
  f.append(
    ojo,
    quita('Copiar', async () => {
      if (await di('clave-copia', k)) avisa('Copiada. Se borrará del portapapeles en 40 segundos');
    }),
    quita('Editar', async () => {
      const p = await di('clave-ver', k);
      if (p === null) return;
      tapa();
      const e = formulario(k, p, ver);
      f.replaceWith(e);
    }),
    quita('Borrar', async () => {
      await di('clave-quita', k);
      ver();
    }),
  );
  return f;
};
const comprobacion = el('p', { className: 'nota' });
const busca = el('input', {
    type: 'search',
    placeholder: 'Buscar por web o usuario',
    ariaLabel: 'Buscar por web o usuario',
    hidden: true,
  }),
  nueva = el('div', { className: 'anadir' });
pagina(async () => {
  const d = await di('claves'),
    sin = document.activeElement === busca;
  busca.hidden = !d.lista.length;
  nueva.replaceChildren();
  const lista = el('section', {}),
    pinta = () => {
      const q = busca.value.trim().toLowerCase(),
        l = d.lista.filter(k => (k.o + ' ' + k.u).toLowerCase().includes(q));
      lista.replaceChildren(
        ...(l.length
          ? l.map(guardada)
          : [el('div', { className: 'v', textContent: 'Ninguna con esa web o ese usuario' })]),
      );
    };
  busca.oninput = pinta;
  pinta();
  if (sin) setTimeout(() => busca.focus());
  return [
    !d.posible
      ? nada('Este equipo no tiene un llavero donde cifrarlas, así que Ruster no guarda contraseñas.')
      : [
          el(
            'div',
            { className: 'chs', style: 'margin-bottom:16px' },
            bot('Añadir…', () => nueva.replaceChildren(el('section', {}, formulario(null, '', ver)))),
            bot('Importar de otro navegador (CSV)…', async () => {
              avisa(await di('claves-trae'));
              ver();
            }),
            d.lista.length > 0 && bot('Exportar…', async () => avisa(await di('claves-saca'))),
          ),
          nueva,
          d.lista.length > 0 && filtradas(d),
          d.lista.length > 0 && el('h2', { textContent: 'Guardadas' }),
          d.lista.length
            ? [lista, comprobacion]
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
  ].flat(3);
}, busca);
di('claves-comprueba').then(si => {
  comprobacion.textContent = si
    ? 'Para verlas, copiarlas, editarlas o exportarlas, el equipo te pregunta quién eres. Vale durante un minuto.'
    : 'Este equipo no le deja a Ruster preguntar quién eres: quien lo use con tu sesión abierta puede verlas.';
});
