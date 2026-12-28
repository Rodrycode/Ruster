// Traducir la página, en el mundo aparte. No hace nada hasta que Ruster lo pide: junta el texto por párrafos, pide su traducción y la pone
// como texto, en los mismos nodos. Los elementos no se crean de nuevo: así siguen funcionando los enlaces y lo que la web les haya puesto.
{
  // Lo que no se lee nunca: código, lo que se escribe y lo que la web dice que no se traduzca.
  const FUERA =
      'head,script,style,noscript,template,code,pre,kbd,samp,var,textarea,input,select,datalist,canvas,svg,math,iframe,object,embed,audio,video,[translate=no],.notranslate,[role=textbox],[role=searchbox]',
    // De estos se puede hacer otro igual si la frase queda partida en dos.
    COPIABLE = /^(A|ABBR|B|BDI|CITE|DEL|DFN|EM|FONT|I|INS|LABEL|MARK|Q|S|SMALL|SPAN|STRONG|SUB|SUP|TIME|U)$/,
    LETRA = /\p{L}{2}/u,
    // Sin nada que leer, o la llamada a una nota, como «[2]».
    HUECO = /^([^\p{L}\p{N}]*|\s*\[[^\]]{1,20}\]\s*)$/u,
    SUELTA = /^(https?:\/\/|www\.)?\S+[.@/]\S+$/i;
  // Si lo dice de la página entera, aquí manda quien ha pedido traducirla.
  const entera = e => e === document.documentElement || e === document.body,
    fuera = e => (!entera(e) && e.matches(FUERA)) || e.isContentEditable,
    enLinea = e => /^(inline|contents|ruby)/.test(getComputedStyle(e).display),
    escapa = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let activo = null;

  /// Una muestra de lo que se lee, para saber el idioma.
  const muestra = () => {
    let texto = '';
    const w = document.createTreeWalker(document.body || document, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, n =>
      n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : fuera(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP,
    );
    for (let i = 0; i < 4000 && texto.length < 3000 && w.nextNode(); i++) {
      const t = w.currentNode.data.trim();
      if (LETRA.test(t) && w.currentNode.parentElement?.checkVisibility()) texto += t + ' ';
    }
    ipcRenderer.send('traducir-mira', { texto: texto.slice(0, 3000), lang: document.documentElement?.lang || '' });
  };

  const empieza = a => {
    para();
    const yo = (activo = { a }),
      pendientes = new Set(), // Párrafos por traducir.
      hechos = new Map(), // De cada nodo de texto, su párrafo ya traducido.
      cambios = new Map(); // De cada nodo de texto tocado: lo que decía y lo que se le ha puesto.
    const lang = document.documentElement.lang;

    /// Los párrafos que hay debajo: grupos de nodos seguidos que se leen de un tirón.
    const recoge = raiz => {
      if (raiz.nodeType === 3) raiz = raiz.parentNode;
      if (!raiz?.isConnected) return;
      const e = raiz.nodeType === 1 ? raiz : raiz.host;
      if (!e || e.isContentEditable) return;
      for (let x = e.closest(FUERA); x; x = x.parentElement?.closest(FUERA)) if (!entera(x)) return;
      bloque(raiz);
    };
    /// ¿Se puede leer entero dentro de una frase? Lo que no se traduce también vale: va como un hueco.
    const seguido = n =>
      n.nodeType === 3 ||
      (n.nodeType === 1 &&
        n.tagName !== 'BR' &&
        enLinea(n) &&
        (fuera(n) || (!n.shadowRoot && [...n.childNodes].every(x => x.nodeType === 8 || seguido(x)))));
    const bloque = e => {
      let grupo = [];
      const cierra = () => {
        const l = grupo.filter(tieneTexto);
        // Elementos sueltos sin texto entre medias, como los de un menú: cada uno es lo suyo.
        if (l.length > 1 && !grupo.some(n => n.nodeType === 3 && n.data.trim()))
          for (const n of l) pendientes.add({ nodos: [n], padre: e });
        else if (l.length) pendientes.add({ nodos: grupo, padre: e });
        grupo = [];
      };
      if (e.shadowRoot) {
        vigila(e.shadowRoot);
        bloque(e.shadowRoot);
      }
      for (const n of e.childNodes) {
        if (n.nodeType !== 1 && n.nodeType !== 3) continue;
        if (seguido(n)) {
          grupo.push(n);
          continue;
        }
        cierra();
        if (n.nodeType === 1 && !fuera(n)) bloque(n);
      }
      cierra();
    };
    const tieneTexto = n => {
      if (n.nodeType === 3) return LETRA.test(n.data) && !hechos.has(n);
      return !fuera(n) && [...n.childNodes].some(tieneTexto);
    };

    /// El párrafo con marcas: cada elemento lleva un número, y lo que no se traduce va como una imagen.
    const escribe = u => {
      u.partes = [];
      const e = u.padre.nodeType === 1 ? u.padre : u.padre.host,
        espacios = /^(pre|break)/.test(getComputedStyle(e).whiteSpace) ? /[^\S\n]+/g : /\s+/g;
      const va = n => {
        if (n.nodeType === 3) return escapa(n.data.replace(espacios, ' '));
        if (n.nodeType !== 1) return '';
        const i = u.partes.push(n) - 1;
        if (fuera(n) || HUECO.test(n.textContent)) return `<img i="${i}">`;
        return `<i i="${i}">${[...n.childNodes].map(va).join('')}</i>`;
      };
      return (u.escrito = u.nodos.map(va).join(''));
    };
    /// El motor se come a veces el espacio de al lado de un hueco.
    const separa = (t, antes) =>
      t.replace(/(\S?)(<img i="\d+">)(?=(\S?))/g, (m, a, h, d) => {
        const [, x, y] = new RegExp(`(\\s?)${h}(\\s?)`).exec(antes) || [];
        return a + (a && x ? ' ' : '') + h + (d && y && !/[.,;:!?)\]]/.test(d) ? ' ' : '');
      });
    /// Lo que vuelve, en un árbol: textos y `{ i, hijos }`. Solo se entienden esas marcas; cualquier otra cosa es texto.
    const SIGNOS = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' },
      claro = t =>
        t.replace(/&(?:#(\d+)|#x([0-9a-f]+)|(\w+));/gi, (m, d, h, k) => {
          const c = d ? +d : h ? parseInt(h, 16) : 0;
          return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : (SIGNOS[k] ?? m);
        });
    const entiende = t => {
      const raiz = { hijos: [] },
        pila = [raiz];
      let i = 0;
      for (const m of t.matchAll(/<(img|i) i="(\d+)"\s*\/?>|<\/i>/g)) {
        if (m.index > i) pila.at(-1).hijos.push(claro(t.slice(i, m.index)));
        i = m.index + m[0].length;
        if (m[1]) {
          const x = { i: +m[2], hijos: [] };
          pila.at(-1).hijos.push(x);
          if (m[1] === 'i') pila.push(x);
        } else if (pila.length > 1) pila.pop();
      }
      if (i < t.length) raiz.hijos.push(claro(t.slice(i)));
      return raiz.hijos;
    };
    /// Pone el texto en los nodos que ya había. Lo que sobra se vacía, no se quita: la web puede guardar una referencia.
    const pon = (u, t) => {
      const usados = new Set();
      u.puestos = [];
      // Cómo estaba todo, por si algo cambia de sitio o de dentro de qué.
      u.orden = [
        { padre: u.padre, nodos: u.nodos },
        ...u.partes.filter(e => !fuera(e)).map(e => ({ padre: e, nodos: [...e.childNodes] })),
      ];
      const dice = (n, x) => {
        if (!cambios.has(n)) cambios.set(n, { antes: n.data });
        cambios.get(n).puesto = x;
        n.data = x;
      };
      const coloca = (padre, nodos, hijos, tope) => {
        const libres = nodos.filter(n => n.nodeType === 3),
          salen = [];
        for (const h of hijos) {
          if (typeof h === 'string') {
            const n = libres.shift() || document.createTextNode('');
            if (n.parentNode !== padre) u.puestos.push(n);
            dice(n, h);
            hechos.set(n, u);
            salen.push(n);
            continue;
          }
          const e = u.partes[h.i];
          if (!e) continue;
          if (!usados.has(e)) {
            usados.add(e);
            salen.push(e);
            if (!fuera(e) && h.hijos.length) coloca(e, [...e.childNodes], h.hijos, null);
          } else if (h.hijos.length && COPIABLE.test(e.tagName)) {
            const c = e.cloneNode(false);
            c.removeAttribute('id');
            u.puestos.push(c);
            coloca(c, [], h.hijos, null);
            salen.push(c);
          } else if (h.hijos.length) salen.push(...coloca(padre, [], h.hijos, false));
        }
        if (tope === false) return salen;
        for (const n of libres) {
          if (n.data.trim()) dice(n, '');
          hechos.set(n, u);
        }
        // Lo que el motor se haya dejado sigue ahí, detrás.
        const van = [...salen, ...nodos.filter(n => !salen.includes(n))];
        if (van.some((n, i) => n !== nodos[i])) {
          u.movido = true;
          for (const n of van) padre.insertBefore(n, tope);
        }
        return salen;
      };
      const tope = u.nodos.at(-1).nextSibling;
      // Los espacios de los lados, como estaban: separan de lo de al lado.
      const todo = u.nodos.map(n => (n.nodeType === 3 ? n.data : 'x')).join('');
      coloca(
        u.padre,
        u.nodos,
        [
          ...(/^\s/.test(todo) ? [' '] : []),
          ...entiende(separa(t.trim(), u.escrito)),
          ...(/\s$/.test(todo) ? [' '] : []),
        ].reduce((l, x) => {
          if (typeof x === 'string' && typeof l.at(-1) === 'string') l.push(l.pop() + x);
          else l.push(x);
          return l;
        }, []),
        tope,
      );
      // Si el motor ha perdido una marca, su texto ya está en la frase: que no salga dos veces.
      for (const e of u.partes)
        if (!usados.has(e) && !fuera(e) && !HUECO.test(e.textContent))
          for (const n of e.childNodes)
            if (n.nodeType === 3) {
              dice(n, '');
              hechos.set(n, u);
            }
    };

    /// Lo que está a la vista, primero; luego, lo que queda por debajo; y al final, lo de arriba.
    const turno = u => {
      const e = u.padre.nodeType === 1 ? u.padre : u.padre.host,
        r = e?.getBoundingClientRect();
      if (!r || (!r.width && !r.height)) return 1e7;
      return r.bottom < 0
        ? 1e6 - r.bottom
        : r.top > innerHeight
          ? 1e3 + r.top
          : Math.max(0, r.top) / 1e3 + (e.textContent.length < 60 ? 100 : 0); // Antes un párrafo que un menú.
    };
    const sigue = u => u.padre.isConnected && u.nodos.every(n => n.parentNode === u.padre);
    let primera = true;
    const tanda = () => {
      const l = [...pendientes].map(u => [turno(u), u]).sort((a, b) => a[0] - b[0]),
        r = [];
      let n = 0;
      // La primera es corta, para que se empiece a leer cuanto antes.
      for (const [, u] of l) {
        if (r.length >= 40 || (r.length && n > (primera ? 400 : 1500))) break;
        pendientes.delete(u);
        if (!sigue(u) || !u.nodos.some(tieneTexto)) continue;
        const t = escribe(u);
        if (t.length > 8000 || SUELTA.test(t.trim())) continue;
        u.dice = u.nodos.map(x => x.textContent).join('');
        n += t.length;
        r.push([u, t.trim()]);
      }
      primera = false;
      return r;
    };
    let andando = false;
    const anda = async () => {
      if (andando) return;
      andando = true;
      try {
        while (activo === yo && pendientes.size) {
          if (document.hidden) {
            await new Promise(s => document.addEventListener('visibilitychange', s, { once: true }));
            continue;
          }
          const l = tanda();
          if (!l.length) continue;
          const r = await ipcRenderer.invoke(
            'traducir-textos',
            l.map(x => x[1]),
          );
          if (activo !== yo) return;
          if (!r) return para();
          atiende(vigia.takeRecords());
          l.forEach(([u], i) => {
            if (!r[i]) return;
            // Si la web lo ha cambiado mientras tanto, se vuelve a leer.
            if (!sigue(u) || u.nodos.map(x => x.textContent).join('') !== u.dice) recoge(u.padre);
            else pon(u, r[i]);
          });
          vigia.takeRecords(); // Lo que se acaba de poner no es nuevo.
        }
      } finally {
        andando = false;
      }
    };

    /// Lo nuevo de la página. Lo que se acaba de poner aquí no cuenta.
    const nuevos = new Set();
    let reloj;
    const atiende = l => {
      for (const m of l) {
        if (m.type === 'characterData') {
          const c = cambios.get(m.target);
          if (c && c.puesto === m.target.data) continue;
          olvida(m.target);
          nuevos.add(m.target);
        } else for (const n of m.addedNodes) if (n.nodeType === 1 || n.nodeType === 3) nuevos.add(n);
      }
      if (nuevos.size) reloj ||= setTimeout(repasa, 150);
    };
    /// La web ha escrito encima: ese texto ya es suyo.
    const olvida = n => {
      cambios.delete(n);
      hechos.delete(n);
    };
    const repasa = () => {
      reloj = null;
      if (activo !== yo) return;
      const l = [...nuevos];
      nuevos.clear();
      for (const n of l) {
        const c = n.nodeType === 3 && cambios.get(n);
        if (c && c.puesto === n.data) continue;
        if (!n.isConnected || l.some(x => x !== n && x.contains(n))) continue;
        if (n.nodeType === 1 && !enLinea(n)) recoge(n);
        // Un trozo nuevo en una frase ya traducida va solo; si no lo está, con lo que tenga al lado.
        else if (![...n.parentNode.childNodes].some(x => hechos.has(x))) recoge(n.parentNode);
        else if (tieneTexto(n)) pendientes.add({ nodos: [n], padre: n.parentNode });
      }
      anda();
    };
    const vigia = new MutationObserver(atiende),
      vigilados = new Set(),
      vigila = r => {
        if (vigilados.has(r)) return;
        vigilados.add(r);
        vigia.observe(r, { childList: true, subtree: true, characterData: true });
      };
    yo.vuelve = () => {
      vigia.disconnect();
      clearTimeout(reloj);
      const us = new Set(hechos.values());
      for (const u of us) {
        for (const n of u.puestos || []) n.remove();
        for (const { padre, nodos } of (u.movido && u.orden) || []) {
          const l = nodos.filter(n => n.isConnected);
          if (!l.length) continue;
          const marca = document.createComment('');
          const ultimo = [...padre.childNodes].findLast(n => l.includes(n));
          ultimo ? ultimo.after(marca) : padre.append(marca);
          marca.before(...l);
          marca.remove();
        }
      }
      for (const [n, c] of cambios) if (n.data === c.puesto) n.data = c.antes;
      if (document.documentElement.lang === yo.a) document.documentElement.lang = lang;
    };
    vigila(document);
    document.documentElement.lang = a; // Para los lectores de pantalla y los guiones de final de línea.
    recoge(document.body);
    anda();
  };
  const para = () => {
    const x = activo;
    activo = null;
    x?.vuelve();
  };
  ipcRenderer.on('traducir', (_, x) => {
    if (x.o === 'mira') muestra();
    else if (x.o === 'empieza') empieza(x.a);
    else para();
  });
}
