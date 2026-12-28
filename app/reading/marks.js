// Lo que hace falta en la página para leerla en voz alta: partir el texto en frases y marcar por cuál va. Corre en un mundo aparte.
globalThis.__voz ??= (() => {
  const NOMBRE = 'ruster-voz',
    LARGA = 260;
  let rangos = [],
    ultimo = null;
  const bloques = new WeakMap();
  const bloque = e => {
    if (!e || bloques.has(e)) return bloques.get(e);
    const b = /^(inline$|contents|ruby)/.test(getComputedStyle(e).display) ? bloque(e.parentElement) || e : e;
    bloques.set(e, b);
    return b;
  };
  const vale = n => {
    const e = n.parentElement;
    return (
      e &&
      !e.closest('script,style,noscript,template,textarea,select,[aria-hidden=true]') &&
      e.checkVisibility?.() !== false
    );
  };
  function textos(raiz) {
    if (raiz.nodeType === 3) return [raiz];
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT),
      l = [];
    while (w.nextNode()) l.push(w.currentNode);
    return l;
  }
  /// Trozos de una frase muy larga, por una coma o un espacio.
  function parte(t, desde) {
    const l = [];
    while (t.length > LARGA) {
      let i = Math.max(t.lastIndexOf(', ', LARGA), t.lastIndexOf('; ', LARGA));
      if (i < LARGA / 3) i = t.lastIndexOf(' ', LARGA);
      if (i < 1) i = LARGA - 1;
      l.push([desde, desde + i + 1]);
      t = t.slice(i + 1);
      desde += i + 1;
    }
    l.push([desde, desde + t.length]);
    return l;
  }
  return {
    /// Las frases, en orden. `que`: «seleccion» o «articulo».
    prepara(que) {
      rangos = [];
      let rango;
      if (que === 'seleccion') {
        const s = getSelection();
        if (!s.rangeCount || s.isCollapsed) return null;
        rango = s.getRangeAt(0);
      } else {
        const a = document.getElementById('articulo');
        if (!a) return null;
        rango = document.createRange();
        rango.selectNodeContents(a);
      }
      const raiz = rango.commonAncestorContainer,
        grupos = [];
      for (const n of textos(raiz)) {
        if (!rango.intersectsNode(n) || !vale(n)) continue;
        const a = n === rango.startContainer ? rango.startOffset : 0,
          b = n === rango.endContainer ? rango.endOffset : n.length;
        if (b <= a) continue;
        const de = bloque(n.parentElement);
        if (grupos.at(-1)?.de !== de) grupos.push({ de, t: '', l: [] });
        const g = grupos.at(-1);
        g.l.push({ n, a, i: g.t.length });
        g.t += n.data.slice(a, b);
      }
      const e = raiz.nodeType === 1 ? raiz : raiz.parentElement,
        idioma = (e?.closest('[lang]') || document.documentElement).lang || '';
      let corta;
      try {
        corta = new Intl.Segmenter(idioma || 'es', { granularity: 'sentence' });
      } catch {
        corta = new Intl.Segmenter('es', { granularity: 'sentence' });
      }
      const trozos = [];
      for (const g of grupos) {
        // Los saltos de línea del código no acaban frase, y uno por uno no se mueve nada de sitio.
        const t = g.t.replace(/\s/g, ' '),
          en = (i, fin) => {
            const x = g.l.findLast(y => (fin ? y.i < i : y.i <= i)) || g.l[0];
            return [x.n, x.a + i - x.i];
          };
        for (const { segment, index } of corta.segment(t))
          for (const [a, b] of parte(segment, index)) {
            const dice = t.slice(a, b).trim();
            if (!/[\p{L}\p{N}]/u.test(dice)) continue;
            const r = document.createRange();
            r.setStart(...en(a, false));
            r.setEnd(...en(a + t.slice(a, b).trimEnd().length, true));
            rangos.push(r);
            trozos.push(dice);
          }
      }
      return { trozos, idioma };
    },
    marca(i) {
      const r = rangos[i];
      if (!r) return;
      if (!ultimo) getSelection().removeAllRanges(); // Encima de lo seleccionado no se vería la marca.
      CSS.highlights?.set(NOMBRE, new Highlight(r));
      // La página la sigue, salvo que el usuario se haya ido a mirar otra parte.
      const c = r.getBoundingClientRect(),
        a = ultimo?.getBoundingClientRect();
      ultimo = r;
      const iba = !a || (a.bottom > 0 && a.top < innerHeight);
      if (iba && (c.height || c.width) && (c.top < 70 || c.bottom > innerHeight - 40))
        r.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    },
    quita() {
      CSS.highlights?.delete(NOMBRE);
      rangos = [];
      ultimo = null;
    },
  };
})();
