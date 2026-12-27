// La VPN: encenderla, apagarla y elegir desde qué país se navega. La lista se comprueba, se ordena y quita sola los que no responden.
seccion('seguridad', 'Seguridad', () => {
  const vpn = el('section', {}),
    lista = el('section', { className: 'elige' }),
    res = el('small', { role: 'status' }),
    gu = quita('Comprobar', () => comprueba()),
    hace = t => new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
  lista.setAttribute('role', 'radiogroup');
  lista.ariaLabel = 'Desde dónde navegas';
  let reloj = null,
    visto = '';
  async function comprueba() {
    const r = di('paises-comprueba');
    await pinta();
    const mal = await r;
    await pinta();
    if (mal) res.textContent = mal;
    return !mal;
  }
  const pon = c => di('pais-defecto', c).then(pinta);
  /// Enciende con el último que se usó o, si no, con el más rápido. La primera vez hay que buscarlo.
  async function enciende() {
    let e = await di('paises');
    if (!e.lista.length) {
      if (!(await comprueba())) return pinta();
      e = await di('paises');
    }
    return pon((e.lista.find(x => x.pais === e.ultimo) || e.lista[0]).pais);
  }
  const comoVa = e =>
    !e.vpn
      ? ['VPN apagada', 'Navegas con tu conexión normal']
      : e.vpn.estado === 'listo'
        ? ['VPN encendida: ' + e.vpn.nombre, 'Las webs te ven en ese país. Se queda así hasta que la apagues']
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
      fuera = e.vpn && !e.lista.some(x => x.pais === e.vpn.pais);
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
    lista.replaceChildren(
      opcion('', !e.vpn, 'Mi conexión normal'),
      ...(fuera ? [opcion(e.vpn.pais, true, e.vpn.nombre, el('small', { textContent: 'no respondió' }))] : []),
      ...e.lista.map(x =>
        opcion(
          x.pais,
          e.vpn?.pais === x.pais,
          x.nombre,
          el('button', {
            className: 'q',
            textContent: 'Abrir aparte',
            title: `Una ventana con Tor desde ${x.nombre}, sin cambiar las demás`,
            ariaLabel: 'Abrir ventana desde ' + x.nombre,
            onclick: () => di('pais-abre', x.pais).then(pinta),
          }),
          el('small', {
            textContent: (x.ms / 1000).toFixed(1).replace('.', ',') + ' s',
            title: 'Lo que tarda en responder',
          }),
        ),
      ),
      fila(el('div', {}, res), gu),
    );
    if (foco !== undefined) lista.querySelector(`[data-pais="${foco}"]`)?.focus();
  }
  pinta();
  return [
    vpn,
    el('h2', { textContent: 'Elige desde dónde navegar' }),
    lista,
    el('p', {
      className: 'nota',
      textContent:
        'Gratis y sin cuenta, por la red Tor: va más lento. Si un país deja de responder, te quedas sin red; nunca sales por tu conexión sin saberlo.',
    }),
  ];
});
