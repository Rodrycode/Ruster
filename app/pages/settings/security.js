// La VPN: encenderla, apagarla y elegir desde qué país se navega. Arriba, lo de cada uno: su conexión, sus VPN y los países con estrella.
// Debajo, los demás, de diez en diez: se comprueban, se ordenan y los que no responden desaparecen.
seccion('seguridad', 'Seguridad', d => {
  const vpn = el('section', {}),
    mio = el('section', { className: 'elige' }),
    lista = el('section', { className: 'elige' }),
    res = el('small', { role: 'status' }),
    gu = quita('Comprobar', () => comprueba()),
    hace = t => new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
  mio.ariaLabel = 'Desde dónde navegas';
  lista.ariaLabel = 'Más países';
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
    if (caben >= hay) await comprueba(true);
    caben += TANDA;
    visto = '';
    const mal = res.textContent;
    await pinta();
    if (caben >= hay && /^Ninguno/.test(mal)) res.textContent = mal;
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
      ? ['VPN apagada', 'Navegas con tu conexión normal']
      : e.vpn.estado === 'listo'
        ? ['VPN encendida: ' + e.vpn.nombre, 'Se queda así hasta que la apagues, también al volver a abrir Ruster']
        : e.vpn.estado === 'mal'
          ? [`La VPN no conecta con ${e.vpn.nombre}`, 'No sale nada por tu conexión. Elige otro país o apágala']
          : [`Conectando con ${e.vpn.nombre}…`, 'Tarda unos segundos. Mientras tanto no sale nada por tu conexión'];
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
          textContent: 'Abrir aparte',
          title: `Una ventana con Tor desde ${nombre}, sin cambiar las demás`,
          ariaLabel: 'Abrir ventana desde ' + nombre,
          onclick: () => di('pais-abre', c).then(pinta),
        }),
      el('small', {
        textContent: x ? (x.ms / 1000).toFixed(1).replace('.', ',') + ' s' : 'no respondió',
        title: x ? 'Lo que tarda en responder' : 'En la última comprobación',
      }),
      el('button', {
        className: 'fav' + (fav ? ' si' : ''),
        textContent: fav ? '★' : '☆',
        title: fav ? 'Quitar de tus favoritos' : 'Poner arriba, con tus favoritos',
        ariaLabel: (fav ? 'Quitar de favoritos ' : 'Poner en favoritos ') + nombre,
        ariaPressed: String(fav),
        onclick: () => di('pais-favorito', c).then(pinta),
      }),
    );
  };
  /// Añadir una propia: un archivo o un servidor. Se guarda, se enciende y queda en la lista.
  const caja = el('section', { className: 'anade', hidden: true }),
    abre = quita('+ Añadir una VPN propia', () => {
      caja.hidden = !caja.hidden;
      if (!caja.hidden) formulario();
    });
  function formulario() {
    const campo = (t, ph, type = 'text') => el('input', { type, placeholder: ph, ariaLabel: t, spellcheck: false }),
      nombre = campo('Nombre', 'Nombre'),
      host = campo('Servidor', 'servidor'),
      puerto = Object.assign(campo('Puerto', 'puerto'), { style: 'width:80px' }),
      usuario = campo('Usuario', 'usuario, si tiene'),
      clave = campo('Contraseña', 'contraseña', 'password'),
      mal = el('small', { role: 'status', className: 'largo' }),
      tipo = el(
        'select',
        { ariaLabel: 'Tipo de VPN', onchange: () => cual() },
        el('option', { value: 'wireguard', textContent: 'Archivo de WireGuard' }),
        el('option', { value: 'socks5', textContent: 'Servidor SOCKS5' }),
      ),
      archivo = bot('Elegir archivo…', async () => {
        const a = await di('vpn-archivo');
        if (!a) return;
        mal.textContent = a.mal || '';
        if (a.mal) return;
        texto = a.texto;
        archivo.textContent = a.nombre + '.conf';
        nombre.value ||= a.nombre;
      }),
      servidor = el('div', { className: 'campos' }, host, puerto, usuario, clave),
      guarda = bot('Guardar y conectar', async () => {
        const wg = tipo.value === 'wireguard';
        if (wg && !texto) return void (mal.textContent = 'Elige antes el archivo');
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
      pie.textContent = wg
        ? 'Lo das de alta en la web de tu VPN, en su apartado de WireGuard, y te baja un archivo .conf. Lo tienen Proton VPN, Mullvad y otras, o la que te hayas montado tú.'
        : 'Los datos los da tu VPN, si ofrece SOCKS5. No suelen ser los de tu cuenta.';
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
      ? `Buscando los países que funcionan… ${e.hechos} de ${e.total}`
      : e.cuando
        ? 'Comprobado: ' + hace(e.cuando)
        : 'Pulsa Comprobar para ver los países que funcionan';
    // Sin cambios no se vuelve a pintar: así no se pierde el foco ni un clic a medias.
    const k = JSON.stringify([e, va]);
    if (k === visto) return;
    visto = k;
    res.textContent = va;
    const [t, pie] = comoVa(e),
      foco = document.activeElement?.dataset?.pais,
      esFav = c => e.favoritos.some(x => x.pais === c),
      suelto = e.vpn && !e.vpn.propia && !esFav(e.vpn.pais) && !e.lista.some(x => x.pais === e.vpn.pais),
      otros = e.lista.filter(x => !esFav(x.pais));
    vpn.replaceChildren(
      fila(
        txt(t, pie, 1),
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
      opcion('', !e.vpn, 'Mi conexión normal'),
      ...e.propias.map(x =>
        opcion(
          x.clave,
          e.vpn?.pais === x.clave,
          x.nombre,
          el('button', {
            className: 'q',
            textContent: 'Quitar',
            ariaLabel: 'Quitar ' + x.nombre,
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
        (otros.length > caben || (e.cuando && e.quedan > 0)) &&
          Object.assign(quita('Ver más', verMas), { disabled: e.comprobando && otros.length <= caben }),
        gu,
      ),
    );
    if (foco !== undefined) document.querySelector(`.opcion[data-pais="${foco}"]`)?.focus();
  }
  pinta();
  return [
    vpn,
    el('h2', { textContent: 'Elige desde dónde navegar' }),
    mio,
    el('p', { className: 'nota mas' }, abre),
    caja,
    el('h2', { textContent: 'Países' }),
    lista,
    el('p', {
      className: 'nota',
      textContent:
        'Gratis y sin cuenta, por la red Tor: va más lento. La estrella los pone arriba. Si la VPN deja de responder, te quedas sin red; nunca sales por tu conexión sin saberlo.',
    }),
    el('h2', { textContent: 'Webs sin cifrar' }),
    el(
      'section',
      {},
      int(
        d,
        'avisaSinCifrar',
        'Avisar antes de abrir una web sin cifrar',
        'Ruster las abre cifradas siempre que se puede. Si una no puede, la abre igual y lo dice en la barra; con esto, te pregunta antes',
      ),
    ),
    el('h2', { textContent: 'Webs falsas' }),
    el(
      'section',
      {},
      int(
        d,
        'antifraude',
        'Avisar de las webs que roban cuentas',
        'Las que imitan a tu banco o a otra web, las que piden lo que no deben y las denunciadas. Se mira en tu equipo: nadie sabe dónde entras',
      ),
    ),
  ];
});
