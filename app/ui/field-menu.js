// El botón derecho en una casilla de la barra o del panel. El menú es del sistema y lo pone menus.js; aquí se le cuenta
// lo que hay escrito y seleccionado, y se cuida de que al abrirlo no se pierda.
const Casilla = (() => {
  let abierto = null,
    pulsada = null;
  const esCampo = e =>
      e?.matches?.('textarea,input:not([type=checkbox],[type=radio],[type=range])') && !e.disabled ? e : null,
    seleccion = e => [e.selectionStart ?? 0, e.selectionEnd ?? 0];
  // Al pulsar en una casilla que no se estaba usando se selecciona entera. En la que sí, sigue lo que hubiera.
  addEventListener(
    'pointerdown',
    v => {
      const e = v.button === 2 && esCampo(v.target);
      pulsada = e ? { e, sel: document.activeElement === e ? seleccion(e) : null } : null;
    },
    true,
  );
  addEventListener('contextmenu', v => {
    const e = esCampo(v.target);
    if (!e && !v.defaultPrevented) v.preventDefault();
    if (!e) return;
    v.preventDefault();
    const p = pulsada?.e === e ? pulsada : null;
    pulsada = null;
    e.focus();
    if (p && !p.sel) e.select();
    else if (p) e.setSelectionRange(...p.sel);
    const [a, b] = seleccion(e);
    abierto = { e, a, b };
    ruster.di('menu-casilla', {
      texto: e.value,
      a,
      b,
      clave: e.type === 'password',
      fija: e.readOnly,
      deshacer: document.queryCommandEnabled('undo'),
      rehacer: document.queryCommandEnabled('redo'),
    });
  });
  ruster.oye('menu-cerrado', seVa => {
    const m = abierto;
    // El foco puede volver un poco después que el aviso.
    setTimeout(() => {
      if (abierto === m) abierto = null;
    }, 300);
    if (seVa || !m?.e.isConnected || document.activeElement === m.e) return;
    m.e.focus();
    m.e.setSelectionRange(m.a, m.b);
  });
  return { conMenu: () => !!abierto };
})();
