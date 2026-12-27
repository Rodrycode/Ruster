// La VPN: encenderla, apagarla y elegir desde qué país se navega. Arriba, lo de cada uno: su conexión, sus VPN y los países con estrella.
// Debajo, los demás, de diez en diez: se comprueban, se ordenan y los que no responden desaparecen.
seccion('seguridad', t('vpn.seguridad'), d => {
  const vpn = el('section', {}),
    mio = el('section', { className: 'elige' }),
    lista = el('section', { className: 'elige' }),
    res = el('small', { role: 'status' }),
    gu = quita(t('vpn.comprobar'), () => comprueba()),
    hace = f => t.momento(f, { dateStyle: 'medium', timeStyle: 'short' });
  mio.ariaLabel = t('vpn.desdeDonde');
  lista.ariaLabel = t('vpn.masPaises');
  for (const x of [mio, lista]) x.setAttribute('role', 'radiogroup');
  const TANDA = 10;
  let caben = TANDA,
    reloj = null,
    visto = '';
  async function comprueba(mas = false) {
    const r = di('paises-comprueba', mas);
    await pinta();
    const mal = await r;
    await pinta();
    if (mal) res.textContent = mal;
    return !mal;
  }
  /// Diez más. Si ya se ven todos los que han respondido, se prueban otros diez.
  async function verMas() {
    const { lista: l, favoritos } = await di('paises'),
      hay = l.filter(x => !favoritos.some(f => f.pais === x.pais)).length;
    // Si no hay más, se dice aunque la lista se vuelva a pintar.
    const mal = caben >= hay && !(await comprueba(true)) ? res.textContent : '';
    caben += TANDA;
    visto = '';
    await pinta();
    if (mal) res.textContent = mal;
  }
  const pon = c => di('pais-defecto', c).then(pinta);
  /// Enciende con el último que se usó o, si no, con el más rápido. La primera vez hay que buscarlo.
  async function enciende() {
    let e = await di('paises');
    if (e.propias.some(x => x.clave === e.ultimo)) return pon(e.ultimo);
    if (!e.lista.length && !e.favoritos.length) {
      if (!(await comprueba())) return pinta();
      e = await di('paises');
    }
    return pon(([...e.favoritos, ...e.lista].find(x => x.pais === e.ultimo) || e.favoritos[0] || e.lista[0]).pais);
  }
  const comoVa = e =>
    !e.vpn
      ? [t('vpn.apagada'), t('vpn.normal')]
      : e.vpn.estado === 'listo'
        ? [t('vpn.encendida', { nombre: e.vpn.nombre }), t('vpn.encendidaNota')]
        : e.vpn.estado === 'mal'
          ? [t('vpn.noConectaCon', { nombre: e.vpn.nombre }), t('vpn.noConectaNota')]
          : [t('vpn.conectando', { nombre: e.vpn.nombre }), t('vpn.conectandoNota')];
  /// Una fila que se elige pulsándola entera.
  const opcion = (c, si, titulo, ...mas) => {
    const f = fila(el('b', { className: 'marca' }), txt(titulo), ...mas);
    f.classList.add('opcion');
    f.setAttribute('role', 'radio');
    f.setAttribute('aria-checked', si);
    f.ariaLabel = titulo;
    f.tabIndex = 0;
    f.dataset.pais = c;
    f.onclick = v => v.target.closest('button') || si || pon(c);
    f.onkeydown = v => {
      if (v.target !== f || !['Enter', ' '].includes(v.key)) return;
      v.preventDefault();
      if (!si) pon(c);
    };
    return f;
  };
  /// Un país, con su estrella. Con ella pasa arriba.
  const pais = (e, { pais: c, nombre }, fav) => {
    const x = e.lista.find(y => y.pais === c);
    return opcion(
      c,
      e.vpn?.pais === c,
      nombre,
      x &&
        el('button', {
          className: 'q',
          textContent: t('vpn.abrirAparte'),
          title: t('vpn.abrirAparteNota', { pais: nombre }),
          ariaLabel: t('vpn.abrirDesde', { pais: nombre }),
          onclick: () => di('pais-abre', c).then(pinta),
        }),
      el('small', {
        textContent: x
          ? t.numero(x.ms / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' s'
          : t('vpn.noRespondio'),
        title: x ? t('vpn.loQueTarda') : t('vpn.ultimaVez'),
      }),
      el('button', {
        className: 'fav' + (fav ? ' si' : ''),
        textContent: fav ? '★' : '☆',
        title: fav ? t('vpn.quitarFavorito') : t('vpn.ponerFavorito'),
        ariaLabel: t(fav ? 'vpn.quitarFavoritoEse' : 'vpn.ponerFavoritoEse', { pais: nombre }),
        ariaPressed: String(fav),
        onclick: () => di('pais-favorito', c).then(pinta),
      }),
    );
  };
  /// Añadir una propia: un archivo o un servidor. Se guarda, se enciende y queda en la lista.
  const caja = el('section', { className: 'anade', hidden: true }),
    abre = quita('+ ' + t('vpn.anadirPropia'), () => {
      caja.hidden = !caja.hidden;
      if (!caja.hidden) formulario();
    });
  function formulario() {
    const campo = (dice, ph, type = 'text') =>
        el('input', { type, placeholder: ph, ariaLabel: dice, spellcheck: false }),
      nombre = campo(t('comun.nombre'), t('comun.nombre')),
      host = campo(t('vpn.servidor'), t('vpn.servidorHueco')),
      puerto = Object.assign(campo(t('vpn.puerto'), t('vpn.puertoHueco')), { style: 'width:80px' }),
      usuario = campo(t('vpn.usuario'), t('vpn.usuarioHueco')),
      clave = campo(t('vpn.clave'), t('vpn.claveHueco'), 'password'),
      mal = el('small', { role: 'status', className: 'largo' }),
      tipo = el(
        'select',
        { ariaLabel: t('vpn.tipo'), onchange: () => cual() },
        el('option', { value: 'wireguard', textContent: t('vpn.archivoWireguard') }),
        el('option', { value: 'socks5', textContent: t('vpn.servidorSocks') }),
      ),
      archivo = bot(t('vpn.elegirArchivo'), async () => {
        const a = await di('vpn-archivo');
        if (!a) return;
        mal.textContent = a.mal || '';
        if (a.mal) return;
        texto = a.texto;
        archivo.textContent = a.nombre + '.conf';
        nombre.value ||= a.nombre;
      }),
      servidor = el('div', { className: 'campos' }, host, puerto, usuario, clave),
      guarda = bot(t('vpn.guardarConectar'), async () => {
        const wg = tipo.value === 'wireguard';
        if (wg && !texto) return void (mal.textContent = t('vpn.eligeAntes'));
        guarda.disabled = true;
        mal.textContent = await di('vpn-propia', {
          nombre: nombre.value,
          ...(wg ? { texto } : { host: host.value, puerto: puerto.value, usuario: usuario.value, clave: clave.value }),
        });
        guarda.disabled = false;
        if (mal.textContent) return;
        caja.hidden = true;
        caja.replaceChildren();
        pinta();
      }),
      pie = el('small', { className: 'largo' });
    let texto = '';
    const cual = () => {
      const wg = tipo.value === 'wireguard';
      archivo.hidden = !wg;
      servidor.hidden = wg;
      pie.textContent = wg ? t('vpn.wireguardNota') : t('vpn.socksNota');
    };
    cual();
    caja.replaceChildren(
      fila(el('div', { className: 'campos' }, tipo, archivo, nombre, servidor)),
      fila(el('div', {}, mal, pie), guarda),
    );
  }
  async function pinta() {
    clearTimeout(reloj);
    const e = await di('paises');
    if (vpn.isConnected || !visto) reloj = setTimeout(pinta, e.comprobando || e.vpn ? 900 : 3000);
    gu.disabled = e.comprobando;
    const va = e.comprobando
      ? t('vpn.buscando', { va: e.hechos, de: e.total })
      : e.cuando
        ? t('vpn.comprobado', { cuando: hace(e.cuando) })
        : t('vpn.pulsaComprobar');
    // Sin cambios no se vuelve a pintar: así no se pierde el foco ni un clic a medias.
    const k = JSON.stringify([e, va]);
    if (k === visto) return;
    visto = k;
    res.textContent = va;
    const [dice, pie] = comoVa(e),
      foco = document.activeElement?.dataset?.pais,
      esFav = c => e.favoritos.some(x => x.pais === c),
      suelto = e.vpn && !e.vpn.propia && !esFav(e.vpn.pais) && !e.lista.some(x => x.pais === e.vpn.pais),
      otros = e.lista.filter(x => !esFav(x.pais));
    vpn.replaceChildren(
      fila(
        txt(dice, pie, 1),
        el('input', {
          type: 'checkbox',
          className: 'i',
          ariaLabel: 'VPN',
          checked: !!e.vpn,
          disabled: e.comprobando && !e.vpn && !e.lista.length,
          onchange: v => (v.target.checked ? enciende() : pon('')),
        }),
      ),
    );
    mio.replaceChildren(
      opcion('', !e.vpn, t('vpn.miConexion')),
      ...e.propias.map(x =>
        opcion(
          x.clave,
          e.vpn?.pais === x.clave,
          x.nombre,
          el('button', {
            className: 'q',
            textContent: t('comun.quitar'),
            ariaLabel: t('vpn.quitarEsa', { nombre: x.nombre }),
            onclick: () => di('vpn-quita', x.clave).then(pinta),
          }),
          el('small', { textContent: x.tipo === 'wireguard' ? 'WireGuard' : 'SOCKS5' }),
        ),
      ),
      ...e.favoritos.map(x => pais(e, x, true)),
    );
    lista.replaceChildren(
      ...(suelto ? [pais(e, e.vpn, false)] : []),
      ...otros.slice(0, caben).map(x => pais(e, x, false)),
      fila(
        el('div', {}, res),
        (otros.length > caben || (!!e.cuando && e.quedan > 0)) &&
          Object.assign(quita(t('vpn.verMas'), verMas), { disabled: e.comprobando && otros.length <= caben }),
        gu,
      ),
    );
    if (foco !== undefined) document.querySelector(`.opcion[data-pais="${foco}"]`)?.focus();
  }
  pinta();
  return [
    vpn,
    el('h2', { textContent: t('vpn.elige') }),
    mio,
    el('p', { className: 'nota mas' }, abre),
    caja,
    el('h2', { textContent: t('vpn.paises') }),
    lista,
    el('p', {
      className: 'nota',
      textContent: t('vpn.paisesNota'),
    }),
    el('h2', { textContent: t('vpn.sinCifrar') }),
    el('section', {}, int(d, 'avisaSinCifrar', t('vpn.sinCifrarAviso'), t('vpn.sinCifrarNota'))),
    el('h2', { textContent: t('vpn.falsas') }),
    el('section', {}, int(d, 'antifraude', t('vpn.falsasAviso'), t('vpn.falsasNota'))),
  ];
});
