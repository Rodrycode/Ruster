// ruster://claves/
/// Las que han salido en una filtración. Va aparte para no esperar a la red al abrir la página.
const filtradas = d => {
  const caja = el('div', {}),
    mira = async () => {
      caja.replaceChildren(el('p', { className: 'nota', textContent: t('claves.comprobando') }));
      const { lista, fallos } = await di('claves-filtradas');
      caja.replaceChildren(
        ...(lista.length
          ? [
              el('h2', { textContent: t('claves.cambialas') }),
              el(
                'section',
                {},
                lista.map(k =>
                  fila(
                    txt(
                      k.o.replace(/^https?:\/\//, ''),
                      `${k.u || t('claves.sinUsuario')} · ${t('claves.vista', { n: k.veces })}`,
                    ),
                    quita(t('claves.cambiarla'), () => di('clave-cambia', k)),
                  ),
                ),
              ),
            ]
          : [
              el('p', {
                className: 'nota',
                textContent: fallos ? '' : t('claves.ningunaFiltrada'),
              }),
            ]),
        fallos ? el('p', { className: 'nota', textContent: t('claves.algunaNo') }) : '',
      );
    },
    b = el('input', {
      type: 'checkbox',
      className: 'i',
      checked: !!d.filtradas,
      ariaLabel: t('claves.avisarFiltradas'),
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
      fila(txt(t('claves.avisarFiltradas'), t('claves.avisarFiltradasNota'), 1), b),
    ),
    caja,
  ];
};
const cambiaPin = () => {
  const c = t => el('input', { type: 'password', placeholder: t, ariaLabel: t, autocomplete: 'off', maxLength: 128 }),
    [viejo, nuevo, otra] = [c(t('claves.pinAhora')), c(t('claves.pinNuevo')), c(t('claves.otraVez'))];
  return el(
    'form',
    {
      className: 'f pin',
      onsubmit: async e => {
        e.preventDefault();
        if (nuevo.value !== otra.value) return avisa(t('claves.pinNoCoincide'));
        const mal = await di('passkey-pin', { viejo: viejo.value, nuevo: nuevo.value });
        if (!mal) [viejo, nuevo, otra].forEach(x => (x.value = ''));
        avisa(mal || t('claves.pinCambiado'));
      },
    },
    viejo,
    nuevo,
    otra,
    el('button', { className: 'b', textContent: t('claves.cambiarPin') }),
  );
};
/// Una contraseña a la vista se esconde sola.
const A_LA_VISTA = 30000;
/// El formulario de añadir o, con `k`, de editar. `p`: la que tiene, si ya se ha comprobado quién es.
const formulario = (k, p, acaba) => {
  const campo = (t, ph, value = '') =>
      el('input', { type: 'text', placeholder: ph, ariaLabel: t, value, spellcheck: false, autocomplete: 'off' }),
    w = campo(t('claves.web'), t('comun.ejemplo'), k?.o),
    u = campo(t('vpn.usuario'), t('claves.usuarioHueco'), k?.u),
    c = Object.assign(campo(t('vpn.clave'), t('vpn.claveHueco'), p), { type: 'password' }),
    mal = el('small', { role: 'status', className: 'largo' });
  let reloj;
  const ensena = si => {
      clearTimeout(reloj);
      c.type = si ? 'text' : 'password';
      ojo.textContent = si ? t('comun.ocultar') : t('claves.ver');
      if (si) reloj = setTimeout(() => ensena(false), A_LA_VISTA);
    },
    ojo = quita(t('claves.ver'), () => ensena(c.type === 'password'));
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
        avisa(t('claves.guardada'));
      },
    },
    el('div', { className: 'campos' }, w, u, c, ojo),
    mal,
    el(
      'div',
      { className: 'acc' },
      el('button', { className: 'b', textContent: t('comun.guardar') }),
      Object.assign(
        bot(t('claves.generar'), async () => {
          c.value = await di('clave-genera');
          ensena(true);
        }),
        { type: 'button' },
      ),
      Object.assign(bot(t('comun.cancelar'), acaba), { type: 'button' }),
    ),
  );
};
/// Una guardada. La página no tiene la contraseña hasta que se pide, y Ruster comprueba antes quién la pide.
const guardada = k => {
  const quien = k.u || t('claves.sinUsuario'),
    dentro = txt(k.o.replace(/^https?:\/\//, ''), quien),
    s = dentro.querySelector('small'),
    f = fila(dentro);
  let reloj;
  const tapa = () => {
      clearTimeout(reloj);
      s.textContent = quien;
      s.className = '';
      ojo.textContent = t('claves.ver');
    },
    ojo = quita(t('claves.ver'), async () => {
      if (s.className) return tapa(); // Ya se ve.
      const p = await di('clave-ver', k);
      if (p === null) return;
      s.textContent = `${quien} · ${p}`;
      s.className = 'largo';
      ojo.textContent = t('comun.ocultar');
      reloj = setTimeout(tapa, A_LA_VISTA);
    });
  f.append(
    ojo,
    quita(t('comun.copiar'), async () => {
      if (await di('clave-copia', k)) avisa(t('claves.copiada'));
    }),
    quita(t('comun.editar'), async () => {
      const p = await di('clave-ver', k);
      if (p === null) return;
      tapa();
      const e = formulario(k, p, ver);
      f.replaceWith(e);
    }),
    quita(t('comun.borrar'), async () => {
      await di('clave-quita', k);
      ver();
    }),
  );
  return f;
};
const comprobacion = el('p', { className: 'nota' });
const busca = el('input', {
    type: 'search',
    placeholder: t('claves.buscar'),
    ariaLabel: t('claves.buscar'),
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
        ...(l.length ? l.map(guardada) : [el('div', { className: 'v', textContent: t('claves.ninguna') })]),
      );
    };
  busca.oninput = pinta;
  pinta();
  if (sin) setTimeout(() => busca.focus());
  return [
    !d.posible
      ? nada(t('claves.noHayLlavero'))
      : [
          el(
            'div',
            { className: 'chs', style: 'margin-bottom:16px' },
            bot(t('claves.anadir'), () => nueva.replaceChildren(el('section', {}, formulario(null, '', ver)))),
            bot(t('claves.importar'), async () => {
              avisa(await di('claves-trae'));
              ver();
            }),
            d.lista.length > 0 && bot(t('claves.exportar'), async () => avisa(await di('claves-saca'))),
          ),
          nueva,
          d.lista.length > 0 && filtradas(d),
          d.lista.length > 0 && el('h2', { textContent: t('claves.guardadas') }),
          d.lista.length ? [lista, comprobacion] : nada(t('claves.vacio')),
        ],
    d.passkeys.length > 0 && [
      el('h2', { textContent: t('passkeys.deEsteEquipo') }),
      el(
        'section',
        {},
        d.passkeys.map(k =>
          fila(
            txt(k.rp, k.usuario || k.nombre || t('claves.sinUsuario')),
            quita(t('comun.borrar'), async () => {
              if (await di('passkey-quita', k.id)) ver();
            }),
          ),
        ),
        cambiaPin(),
      ),
      el('small', {
        className: 'nota',
        textContent: t('passkeys.nota'),
      }),
    ],
    d.nunca.length > 0 && [
      el('h2', { textContent: t('datos.noPreguntar') }),
      el(
        'section',
        {},
        d.nunca.map(o =>
          fila(
            txt(o),
            quita(t('datos.volverPreguntar'), async () => {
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
  comprobacion.textContent = si ? t('claves.preguntaQuien') : t('claves.noPreguntaQuien');
});
