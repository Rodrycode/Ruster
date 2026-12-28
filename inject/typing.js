// Si hay algo a medio escribir, para no dormir la pestaña (app/windows/sleep.js). Va en el mundo aparte, y nunca dice qué es.
{
  const tocados = new Set(),
    antes = new WeakMap(),
    dice = e => (e.isContentEditable ? e.textContent.trim() : e.value),
    // Con el teclado o el ratón se entra antes de escribir. Lo que haya entonces es lo de partida: el atributo lo cambian algunas webs.
    entra = v => {
      const e = v.composedPath()[0];
      if (v.isTrusted && e?.nodeType === 1 && !antes.has(e)) antes.set(e, dice(e));
    },
    lleno = e => {
      if (!e.isConnected) return false;
      if (/^(checkbox|radio)$/.test(e.type)) return e.checked !== e.defaultChecked;
      if (e.matches('select')) return true;
      const t = dice(e);
      // Dentro de un componente cerrado no se ve qué hay.
      return t === undefined || t !== (antes.get(e) ?? '');
    },
    enviado = e => {
      // Lo buscado queda escrito en su casilla, pero ya se ha enviado. Con más de una casilla no se da por hecho.
      const suyos = [...tocados].filter(x => x.form === e.form);
      if (suyos.length === 1 && suyos[0].matches('input')) tocados.delete(suyos[0]);
    },
    /// Los editores que van en un marco suyo, sin dirección propia, no pasan por aquí: si tienen texto, se da por escrito.
    editores = () =>
      [...document.querySelectorAll('iframe')].some(f => {
        try {
          const d = f.contentDocument;
          return !!d && (d.designMode === 'on' || d.body?.isContentEditable) && !!d.body.textContent.trim();
        } catch {
          return false;
        }
      });
  addEventListener('focusin', entra, true);
  addEventListener(
    'input',
    v => {
      const e = v.composedPath()[0];
      if (!v.isTrusted || e?.nodeType !== 1) return;
      for (const x of tocados) if (!x.isConnected) tocados.delete(x);
      tocados.add(e);
    },
    true,
  );
  addEventListener(
    'keydown',
    v => {
      const e = v.composedPath()[0];
      if (v.isTrusted && v.key === 'Enter' && !v.isComposing && e?.matches?.('input')) enviado(e);
    },
    true,
  );
  ipcRenderer.on('dormir', (_, id) =>
    ipcRenderer.send('dormir', {
      id,
      que: [...tocados].some(lleno) || editores() ? 'escrito' : window === top && window.opener ? 'abierta' : '',
    }),
  );
}
