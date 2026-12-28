// Sincronizar con otros equipos: activarlo, unirse con la frase y ver cómo va.
seccion('sincronizar', t('sincro.titulo'), () => {
  const caja = el('div'),
    hace = f => (f ? t.momento(f, { dateStyle: 'medium', timeStyle: 'short' }) : t('sincro.nunca')),
    dice = a => t('sincro.aviso.' + a.que, { quien: a.quien || t('sincro.otro') });
  let espera;
  /// La frase, para apuntarla. `nueva`: hay que escribirla en los demás.
  const laFrase = (frase, nueva) =>
    el(
      'section',
      { className: 'frase' },
      fila(
        el('p', { className: 'palabras', textContent: frase }),
        bot(t('comun.copiar'), () => (di('sincro-copia'), avisa(t('sincro.copiada')))),
      ),
      fila(
        txt(
          t('sincro.apuntala'),
          t(nueva ? 'sincro.enLosDemas' : 'sincro.haceFalta') + ' ' + t('sincro.quienLaTenga'),
          1,
        ),
        bot(t('comun.hecho'), () => pinta()),
      ),
    );
  /// Lo que tarda se dice, y mientras no se puede pulsar otra vez.
  const mientras = async (b, f) => {
    b.disabled = true;
    try {
      return await f();
    } finally {
      b.disabled = false;
    }
  };
  const pideFrase = (titulo, dice, boton, f) => {
    const campo = el('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        placeholder: t('sincro.palabras'),
        ariaLabel: titulo,
      }),
      b = el('button', { className: 'b', textContent: boton });
    return el(
      'form',
      {
        className: 'f',
        onsubmit: e => {
          e.preventDefault();
          mientras(b, () => f(campo.value));
        },
      },
      txt(titulo, dice, 1),
      campo,
      b,
    );
  };
  const QUE = txt(t('sincro.que'), t('sincro.queNo'), 1);
  const alVolver = d =>
    d.antes > 0 &&
    fila(
      txt(t('sincro.comoEstaba'), t('sincro.comoEstabaNota', { cuando: hace(d.antes) }), 1),
      bot(t('comun.volver'), async () => {
        await di('sincro-vuelve', 'antes');
        pinta();
      }),
    );
  const apagado = d => [
    el(
      'section',
      {},
      fila(txt(t('sincro.para'), t('sincro.paraNota'), 1)),
      fila(QUE),
      d.posible
        ? fila(
            txt(t('sincro.empezar'), t('sincro.empezarNota')),
            bot(t('sincro.elegirCarpeta'), async e => {
              const r = await mientras(e.target, () => di('sincro-activa'));
              if (!r) return;
              if (r.mal) return avisa(r.mal);
              pinta(r.frase);
            }),
          )
        : fila(txt(t('sincro.aquiNo'), t('sincro.aquiNoNota'), 1)),
      d.posible &&
        pideFrase(t('sincro.unirEste'), t('sincro.unirNota'), t('sincro.unir'), async frase => {
          const r = await di('sincro-une', frase);
          if (!r) return;
          avisa(r.mal || t('sincro.yaEsta'));
          if (!r.mal) pinta();
        }),
      alVolver(d),
    ),
  ];
  const encendido = (d, frase, nueva) => [
    frase && laFrase(frase, nueva),
    d.avisos.length > 0 && el('section', { className: 'ojo' }, ...d.avisos.map(a => fila(txt(dice(a), '', 1)))),
    d.avisos.some(a => a.que === 'frase') &&
      el(
        'section',
        {},
        pideFrase(t('sincro.fraseNueva'), t('sincro.fraseNuevaNota'), t('sincro.usarla'), async f => {
          const mal = await di('sincro-pon-frase', f);
          avisa(mal || t('sincro.otraVez'));
          if (!mal) pinta();
        }),
      ),
    d.borrado &&
      el(
        'section',
        {},
        fila(
          txt(t('sincro.quitadas'), t('sincro.quitadasNota', { cuando: hace(d.borrado) }), 1),
          bot(t('sincro.recuperar'), async () => {
            await di('sincro-vuelve', 'borrado');
            pinta();
          }),
          quita(t('sincro.estaBien'), async () => {
            await di('sincro-olvida');
            pinta();
          }),
        ),
      ),
    el(
      'section',
      {},
      fila(
        txt(t('sincro.ultimaVez'), hace(d.ultima)),
        bot(t('sincro.ya'), async e => {
          await mientras(e.target, () => di('sincro-ya'));
          pinta();
        }),
      ),
      fila(
        txt(t('comun.carpeta'), d.carpeta),
        bot(t('comun.abrir'), () => di('sincro-carpeta')),
      ),
      fila(QUE),
      fila(
        txt(t('sincro.historial'), d.borraHistorial ? t('sincro.historialNo') : t('sincro.historialNota'), 1),
        el('input', {
          type: 'checkbox',
          className: 'i',
          checked: d.historial && !d.borraHistorial,
          disabled: d.borraHistorial,
          ariaLabel: t('sincro.historial'),
          onchange: e => di('sincro-historial', e.target.checked),
        }),
      ),
    ),
    el(
      'section',
      {},
      fila(
        txt(t('sincro.esteEquipo'), t('sincro.esteEquipoNota')),
        el('input', {
          type: 'text',
          maxLength: 60,
          value: d.nombre,
          ariaLabel: t('sincro.nombreEquipo'),
          onchange: e => di('sincro-nombre', e.target.value),
        }),
      ),
      ...d.equipos.map(x =>
        fila(
          txt(
            x.nombre || t('sincro.desconocido'),
            x.t ? t('sincro.ultimaVezDe', { cuando: hace(x.t) }) : t('sincro.noSeLee'),
          ),
          quita(t('comun.quitar'), async () => {
            const r = await di('sincro-quita', x.id);
            if (r) pinta(r.frase, true);
          }),
        ),
      ),
      !d.equipos.length && fila(txt(t('sincro.ninguno'), t('sincro.ningunoNota'), 1)),
    ),
    el(
      'section',
      {},
      fila(
        txt(t('sincro.laFrase'), t('sincro.laFraseNota')),
        bot(t('comun.ver'), async () => pinta(await di('sincro-frase'))),
        bot(t('comun.cambiar'), async e => {
          const r = await mientras(e.target, () => di('sincro-cambia-frase'));
          if (r) pinta(r.frase, true);
        }),
      ),
      alVolver(d),
      fila(
        txt(t('sincro.dejar'), t('sincro.loQueTienes')),
        quita(t('sincro.dejarBoton'), async () => {
          await di('sincro-apaga');
          pinta();
        }),
      ),
    ),
  ];
  async function pinta(frase, nueva) {
    clearTimeout(espera);
    const d = await di('sincro');
    caja.replaceChildren(...(d.activo ? encendido(d, frase, nueva) : apagado(d)).filter(Boolean));
    // Se pone al día sola, sin pisar lo que se esté leyendo o escribiendo.
    const sigue = () => {
      if (!caja.isConnected) return;
      if (document.hidden || caja.contains(document.activeElement) || caja.querySelector('.frase'))
        espera = setTimeout(sigue, 5000);
      else pinta();
    };
    if (d.activo) espera = setTimeout(sigue, 15000);
  }
  pinta();
  return caja;
});
