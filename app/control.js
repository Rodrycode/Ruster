// Vive en un mundo aislado: las webs no ven ni pueden cambiar nada de esto.
globalThis.__c ??= (() => {
  const refs = new Map(),
    de = new WeakMap();
  let n = 0,
    puntero;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const visible = e => {
    const r = e.getBoundingClientRect(),
      s = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const ref = e => {
    let r = de.get(e);
    if (!r) {
      r = 'e' + ++n;
      de.set(e, r);
      refs.set(r, new WeakRef(e));
    }
    return r;
  };
  const nombre = e =>
    (
      e.getAttribute('aria-label') ||
      e.labels?.[0]?.innerText ||
      e.placeholder ||
      e.innerText ||
      (['submit', 'button', 'reset'].includes(e.type) ? e.value : '') ||
      e.title ||
      e.querySelector?.('img[alt]')?.alt ||
      e.name ||
      ''
    )
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 90);
  const secreto = e =>
    e.type === 'password' ||
    /(^|\s)(cc-|current-password|new-password|one-time-code)/.test(e.autocomplete || '') ||
    /card.?num|cvv|cvc|tarjeta/i.test((e.name || '') + ' ' + (e.id || ''));
  const buscar = r => {
    const e = refs.get(r)?.deref();
    if (!e || !e.isConnected) throw Error(`«${r}» ya no está en la página. Vuelve a leerla.`);
    return e;
  };
  const SEL =
    'a[href],button,input:not([type=hidden]),select,textarea,summary,[contenteditable=""],[contenteditable=true],[onclick],' +
    '[role=button],[role=link],[role=checkbox],[role=radio],[role=switch],[role=tab],[role=menuitem],[role=option],[role=combobox],[role=textbox]';
  const todos = (raiz, l = []) => {
    for (const e of raiz.querySelectorAll('*')) {
      if (e.matches(SEL)) l.push(e);
      if (e.shadowRoot) todos(e.shadowRoot, l);
    }
    return l;
  };
  const mover = async (x, y) => {
    if (!puntero || !puntero.isConnected) {
      puntero = document.createElement('div');
      Object.assign(puntero.style, {
        position: 'fixed',
        left: 0,
        top: 0,
        width: '26px',
        height: '26px',
        zIndex: 2147483647,
        pointerEvents: 'none',
        transform: `translate(${innerWidth / 2}px,${innerHeight / 2}px)`,
        transition: 'transform .35s ease-out, opacity .4s',
      });
      const S = 'http://www.w3.org/2000/svg',
        s = document.createElementNS(S, 'svg'),
        p = document.createElementNS(S, 'path');
      s.setAttribute('viewBox', '0 0 26 26');
      p.setAttribute('d', 'M2 2 L2 20 L7 15.5 L10.5 23 L14 21.5 L10.7 14.2 L17.5 14 Z');
      p.setAttribute('fill', '#D3562B');
      p.setAttribute('stroke', '#fff');
      p.setAttribute('stroke-width', '1.8');
      s.append(p);
      puntero.append(s);
      document.documentElement.append(puntero);
      await espera(30);
    }
    puntero.style.opacity = 1;
    puntero.style.transform = `translate(${x - 2}px,${y - 2}px)`;
    await espera(380);
    const este = puntero;
    clearTimeout(este.fin);
    este.fin = setTimeout(() => (este.style.opacity = 0), 6000);
  };
  const en = (x, y) => {
    let e = document.elementFromPoint(x, y);
    while (e?.shadowRoot) {
      const d = e.shadowRoot.elementFromPoint(x, y);
      if (!d || d === e) break;
      e = d;
    }
    return e;
  };
  const centro = e => {
    const r = e.getClientRects()[0] ?? e.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  let blanco;
  return {
    ancho: () => innerWidth,
    leer(desde) {
      const t = document.body?.innerText ?? '';
      const l = todos(document).filter(visible),
        dentro = e => {
          const r = e.getBoundingClientRect();
          return r.bottom > 0 && r.top < innerHeight;
        };
      l.sort((a, b) => dentro(b) - dentro(a));
      const partes = l.slice(0, 250).map(e => {
        let s = `[${ref(e)}] ${e.getAttribute('role') || e.tagName.toLowerCase()}`;
        if (e.type && e.tagName === 'INPUT') s += `/${e.type}`;
        s += ` "${nombre(e)}"`;
        if (secreto(e)) s += ' (secreto: lo escribe el usuario)';
        else if (
          'value' in e &&
          e.value &&
          !['submit', 'button', 'checkbox', 'radio'].includes(e.type) &&
          e.tagName !== 'BUTTON'
        )
          s += ` valor="${String(e.value).slice(0, 80)}"`;
        if (e.checked) s += ' marcado';
        if (e.disabled) s += ' desactivado';
        if (e.href) s += ` → ${String(e.href).slice(0, 140)}`;
        if (!dentro(e)) s += ' (fuera de la vista)';
        return s;
      });
      const m = document.querySelectorAll('iframe').length;
      return (
        `Texto (${t.length} caracteres${t.length > desde + 20000 ? `; sigue con desde=${desde + 20000}` : ''}):\n${t.slice(desde, desde + 20000)}\n\n` +
        `Elementos (${partes.length} de ${l.length}):\n${partes.join('\n')}` +
        (m ? `\n\nHay ${m} recuadros incrustados cuyo contenido no se ve aquí; usa una captura.` : '')
      );
    },
    async apuntar(r, x, y) {
      if (r) {
        blanco = buscar(r);
        blanco.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
        await espera(60);
        [x, y] = centro(blanco);
        const h = en(x, y);
        // Un clic en el hijo (icono, texto) llega igual; si lo tapa otra cosa, hay que avisar.
        if (
          h &&
          h !== blanco &&
          !blanco.contains(h) &&
          !h.contains(blanco) &&
          ![...(blanco.labels ?? [])].some(l => l.contains(h))
        ) {
          await mover(x, y);
          throw Error(`Lo tapa otro elemento: ${h.tagName.toLowerCase()} "${nombre(h)}". Ciérralo antes.`);
        }
        if (h && blanco.contains(h)) blanco = h;
      } else {
        blanco = en(x, y);
        if (!blanco) throw Error('En ese punto no hay nada.');
        if (blanco.tagName === 'IFRAME')
          throw Error('Ese punto está dentro de un recuadro incrustado de otra web; ahí no se puede pulsar.');
      }
      await mover(x, y);
      return 'listo';
    },
    pulsar() {
      const e = blanco;
      if (!e?.isConnected) throw Error('El elemento ha desaparecido antes de pulsarlo.');
      const [x, y] = centro(e),
        o = {
          bubbles: true,
          cancelable: true,
          composed: true,
          view: window,
          clientX: x,
          clientY: y,
          button: 0,
          detail: 1,
        };
      const p = { ...o, pointerId: 1, pointerType: 'mouse', isPrimary: true };
      e.dispatchEvent(new PointerEvent('pointerover', p));
      e.dispatchEvent(new MouseEvent('mouseover', o));
      e.dispatchEvent(new PointerEvent('pointerdown', { ...p, buttons: 1 }));
      if (e.dispatchEvent(new MouseEvent('mousedown', { ...o, buttons: 1 })))
        e.closest('a,button,input,select,textarea,[tabindex],[contenteditable]')?.focus();
      e.dispatchEvent(new PointerEvent('pointerup', p));
      e.dispatchEvent(new MouseEvent('mouseup', o));
      if (typeof e.click === 'function') e.click();
      else e.dispatchEvent(new MouseEvent('click', o));
      return `Pulsado ${e.tagName.toLowerCase()} "${nombre(e)}"`;
    },
    escribir(r, texto, intro) {
      const e = buscar(r);
      if (secreto(e)) throw Error('Ese campo es de contraseña, código o tarjeta: tiene que rellenarlo el usuario.');
      if (e.disabled || e.readOnly) throw Error('Ese campo no se puede cambiar.');
      if (e.tagName === 'SELECT') {
        const o = [...e.options].find(o => o.text.trim() === texto.trim() || o.value === texto);
        if (!o)
          throw Error(
            'No existe esa opción. Hay: ' +
              [...e.options]
                .map(o => o.text.trim())
                .slice(0, 60)
                .join(' | '),
          );
        e.value = o.value;
        e.dispatchEvent(new Event('input', { bubbles: true }));
        e.dispatchEvent(new Event('change', { bubbles: true }));
        return `Elegido "${o.text.trim()}"`;
      }
      if (!('value' in e) && !e.isContentEditable) throw Error('Ahí no se puede escribir.');
      if (['checkbox', 'radio', 'file', 'submit', 'button'].includes(e.type))
        throw Error('Ese control no admite texto; usa clic.');
      e.focus();
      if (e.isContentEditable) {
        getSelection().selectAllChildren(e);
        document.execCommand('insertText', false, texto);
      } else {
        e.select?.();
        try {
          texto ? document.execCommand('insertText', false, texto) : document.execCommand('delete');
        } catch {}
        if (e.value !== texto) {
          const clase = e.tagName === 'TEXTAREA' ? HTMLTextAreaElement : HTMLInputElement;
          Object.getOwnPropertyDescriptor(clase.prototype, 'value').set.call(e, texto);
          e.dispatchEvent(new Event('input', { bubbles: true }));
        }
        e.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (intro) {
        const o = {
          key: 'Enter',
          code: 'Enter',
          keyCode: 13,
          which: 13,
          bubbles: true,
          cancelable: true,
          composed: true,
        };
        const sigue =
          e.dispatchEvent(new KeyboardEvent('keydown', o)) && e.dispatchEvent(new KeyboardEvent('keypress', o));
        e.dispatchEvent(new KeyboardEvent('keyup', o));
        if (sigue && e.form && e.tagName !== 'TEXTAREA') e.form.requestSubmit();
      }
      return `Escrito en "${nombre(e)}"` + (intro ? ' y pulsado Intro' : '');
    },
    desplazar(d) {
      const paso = Math.round(innerHeight * 0.8),
        raiz = document.scrollingElement;
      let q = raiz;
      if (raiz.scrollHeight <= innerHeight + 4) {
        q =
          [...document.querySelectorAll('*')]
            .filter(e => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY))
            .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0] ?? raiz;
      }
      q.scrollTo({
        top: { arriba: q.scrollTop - paso, abajo: q.scrollTop + paso, inicio: 0, fin: q.scrollHeight }[d],
        behavior: 'instant',
      });
      return `Posición ${Math.round(q.scrollTop)} de ${Math.max(0, q.scrollHeight - q.clientHeight)}`;
    },
  };
})();
