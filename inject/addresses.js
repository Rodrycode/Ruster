// Rellenar los datos de contacto y ofrecer guardarlos. Las fichas las tiene app/storage/addresses.js: aquí solo llega la que se elige.
const direcciones = (() => {
  /// Solo los campos que se ven: hay webs que esconden otros para llevarse más datos.
  const seVe = i => {
    if (!visible(i) && !(i.matches('select') && !i.disabled && i.getClientRects().length)) return false;
    if (i.checkVisibility && !i.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = i.getBoundingClientRect(),
      x = r.left + scrollX,
      y = r.top + scrollY;
    if (r.width < 12 || r.height < 8 || x + r.width <= 0 || y + r.height <= 0) return false;
    if (x >= Math.max(document.documentElement.scrollWidth, innerWidth)) return false;
    for (let e = i; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e),
        c = e.getBoundingClientRect();
      if (+s.opacity < 0.1 || /inset\((50|100)%|circle\(0|polygon\(0(px|%)? 0(px|%)?, 0(px|%)? 0/.test(s.clipPath))
        return false;
      if (s.position === 'absolute' && /^rect\((0|1)px,? (0|1)px,? (0|1)px,? (0|1)px\)$/.test(s.clip)) return false;
      if (e === i || s.display === 'contents' || s.overflow === 'visible') continue;
      // Metido en una caja que lo recorta entero. Si se puede llegar a él moviéndola, se ve.
      const cabe = r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom;
      if (c.width < 12 || c.height < 8 || (!cabe && /hidden|clip/.test(s.overflow))) return false;
    }
    return true;
  };
  /// El texto de su etiqueta, sin el de las opciones si el desplegable va dentro.
  const dice = l => {
    if (!l) return '';
    const w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT);
    let t = '';
    while (w.nextNode() && t.length < 80)
      if (!w.currentNode.parentElement?.closest('select,script,style,textarea')) t += w.currentNode.data + ' ';
    return t.slice(0, 80);
  };
  const mira = i =>
    CAMPOS.de({
      tag: i.tagName.toLowerCase(),
      type: i.tagName === 'INPUT' ? (i.getAttribute('type') || '').toLowerCase() : '',
      autocomplete: i.getAttribute('autocomplete'),
      name: i.name,
      id: i.id,
      placeholder: i.placeholder,
      aria: i.ariaLabel,
      etiqueta: dice(i.labels?.[0] || document.getElementById((i.getAttribute('aria-labelledby') || '').split(' ')[0])),
    });
  /// Los de su formulario o, si no hay formulario, los sueltos de la página.
  const todos = f =>
    [...document.querySelectorAll('input,select,textarea')]
      .filter(i => i.form === f)
      .slice(0, 300)
      .map(i => {
        const m = mira(i);
        return m && { ...m, i };
      });
  const elegidos = new WeakSet(); // Los desplegables que ha cambiado el usuario.
  addEventListener('change', e => e.isTrusted && e.target.matches?.('select') && elegidos.add(e.target), true);
  const libre = i => (i.matches('select') ? !elegidos.has(i) : !i.value);

  const IDIOMAS = [
      ...new Set([document.documentElement?.lang?.slice(0, 2) || 'es', 'es', 'en', 'ca', 'gl', 'eu', 'fr', 'pt']),
    ],
    paisEn = (c, l) => {
      try {
        return new Intl.DisplayNames([l], { type: 'region', fallback: 'none' }).of(c) || '';
      } catch {
        return '';
      }
    };
  /// La misma provincia, con sus otros nombres.
  const IGUALES = [
    ['vizcaya', 'bizkaia'],
    ['guipuzcoa', 'gipuzkoa'],
    ['alava', 'araba'],
    ['gerona', 'girona'],
    ['lerida', 'lleida'],
    ['orense', 'ourense'],
    ['la coruna', 'a coruna', 'coruna'],
    ['baleares', 'illes balears', 'islas baleares'],
    ['las palmas', 'las palmas de gran canaria'],
    ['santa cruz de tenerife', 'tenerife'],
    ['navarra', 'nafarroa'],
    ['castellon', 'castello'],
    ['alicante', 'alacant'],
  ];
  const nombres = t => {
    const n = CAMPOS.llano(t);
    return IGUALES.find(l => l.includes(n)) || [n];
  };
  /// La opción que dice lo mismo que la ficha. Si no hay una clara, ninguna.
  const opcion = (s, k, v) => {
    const l = [...s.options].filter(o => !o.disabled);
    if (k === 'telefono-prefijo')
      return l.find(o => o.value === v || o.value === v.slice(1)) || l.find(o => o.text.match(/\+\d+/)?.[0] === v);
    const vale =
      k === 'pais' ? IDIOMAS.map(x => CAMPOS.llano(paisEn(v, x))).filter(Boolean) : nombres(v).filter(Boolean);
    return (
      (k === 'pais' && l.find(o => o.value.toUpperCase() === v)) ||
      l.find(o =>
        [o.text, ...o.text.split('/'), o.value].some(t => nombres(t.replace(/\(.*\)/, '')).some(n => vale.includes(n))),
      )
    );
  };
  const pone = ({ i, k }, v, hecho) => {
    if (!v || !i.isConnected || !libre(i)) return;
    const antes = i.value;
    if (i.matches('select')) {
      const o = opcion(i, k, v);
      if (!o) return false;
      if (o.value !== antes) pon(i, o.value);
    } else {
      if (k === 'pais') v = paisEn(v, IDIOMAS[0]) || paisEn(v, 'es');
      if (/^telefono/.test(k) && (i.type === 'number' || (i.maxLength > 0 && v.length > i.maxLength)))
        v = v.replace(/^\+34/, '').replace(/\D/g, '');
      if (i.maxLength > 0 && v.length > i.maxLength) return;
      pon(i, v);
    }
    hecho.push({ i, antes, puesto: i.value });
  };
  /// Al entrar en un campo, o con el botón derecho (`pedida`), que vale aunque el campo no esté claro.
  function ofrece(i, pedida) {
    const f = i.form || null,
      l = todos(f),
      n = l.findIndex(x => x?.i === i),
      g = CAMPOS.grupo(l, n);
    if (!pedida && (n < 0 || !CAMPOS.claro(g, l[n]) || !seVe(i))) return;
    // El correo de entrar en una cuenta va con su contraseña, no aquí.
    if (!pedida && g.length < 2 && claveDe(f).length) return;
    const van = g.filter(x => seVe(x.i) && libre(x.i)),
      hecho = [],
      vez = espera.nueva(i, x => {
        if (x.deshaz) {
          for (const h of hecho.splice(0).reverse()) if (h.i.isConnected && h.i.value === h.puesto) pon(h.i, h.antes);
          return;
        }
        // El país primero: muchas webs cambian con él las provincias, y tardan un poco.
        const orden = [...van].sort((a, b) => (b.k === 'pais') - (a.k === 'pais')),
          faltan = orden.filter(c => pone(c, x.d[c.k], hecho) === false);
        if (faltan.length)
          for (const ms of [500, 1500])
            setTimeout(() => {
              for (const c of faltan.splice(0)) if (pone(c, x.d[c.k], hecho) === false) faltan.push(c);
            }, ms);
      });
    ipcRenderer.send('direccion-pide', [...new Set(van.map(x => x.k))], ancla(i), vez, !!pedida);
  }

  /// De un desplegable de países, el código.
  const codigo = i => {
    const t = i.matches('select') ? i.selectedOptions[0]?.text || '' : i.value,
      n = CAMPOS.llano(t);
    if (/^[A-Za-z]{2}$/.test(i.value)) return i.value.toUpperCase();
    if (!n) return '';
    for (let a = 65; a < 91; a++)
      for (let b = 65; b < 91; b++) {
        const c = String.fromCharCode(a, b);
        if (new Intl.Locale('und-' + c).region === c && IDIOMAS.some(l => CAMPOS.llano(paisEn(c, l)) === n)) return c;
      }
    return '';
  };
  let enviado = '';
  /// Lo que se acaba de enviar. Si hay dos direcciones, la primera.
  const usada = f => {
    const l = todos(f),
      n = l.findIndex(x => x && /^direccion|^telefono/.test(x.k) && x.i.value && seVe(x.i)),
      d = {};
    for (const { i, k } of CAMPOS.grupo(l, n)) {
      if (d[k] || !i.value || !seVe(i)) continue;
      d[k] = k === 'pais' ? codigo(i) : i.matches('select') && k === 'provincia' ? i.selectedOptions[0]?.text : i.value;
    }
    const t = JSON.stringify(d);
    if (Object.keys(d).length < 3 || t === enviado) return;
    enviado = t;
    ipcRenderer.send('direccion-usada', d);
  };
  const SIGUE = /continu|siguiente|guardar|enviar|pagar|comprar|finaliz|confirm|next|save|submit|checkout|pay|order/i;
  addEventListener('submit', e => navigator.userActivation?.isActive !== false && usada(e.target), true);
  addEventListener(
    'click',
    e => {
      const b = e.isTrusted && e.composedPath().find(n => n.matches?.('button,input[type=submit],[role=button]'));
      if (b && SIGUE.test(b.innerText || b.value || '')) usada(b.form || b.closest('form') || null);
    },
    true,
  );
  return ofrece;
})();
