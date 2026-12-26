// Arrastrar: páginas entre columnas o dentro de una, enlaces de fuera, columnas enteras y el ancho.
let arrastre = null;
const TIPO = 'application/x-ruster';
function empieza(m, x) {
  arrastre = x;
  m.dataTransfer.setData(TIPO, x.tipo);
  m.dataTransfer.effectAllowed = 'copyMove';
  // Quitar cosas de sitio al empezar cancela el arrastre en Chromium: un instante después, ya no.
  setTimeout(() => arrastre && document.body.classList.add('arrastra'));
}
function borraMarcas() {
  for (const e of document.querySelectorAll('.aqui,.final,.izq,.der'))
    e.classList.remove('aqui', 'final', 'izq', 'der');
}
function acaba() {
  arrastre = null;
  borraMarcas();
  document.body.classList.remove('arrastra');
  alCerrarAlgo();
}
addEventListener('dragend', acaba);
// Soltar fuera de una columna no hace nada: sin esto, un enlace de fuera se abriría aquí.
addEventListener('dragover', m => {
  if (m.target.matches?.('input')) return;
  m.preventDefault();
  if (!m.target.closest?.('.col')) {
    m.dataTransfer.dropEffect = 'none';
    borraMarcas();
  }
});
addEventListener('drop', m => !m.target.matches?.('input') && m.preventDefault());

function arrastraPagina(a, p, v) {
  a.addEventListener('dragstart', m => {
    m.stopPropagation();
    m.dataTransfer.setData('text/uri-list', p.url);
    m.dataTransfer.setData('text/plain', p.url);
    empieza(m, { tipo: 'pagina', url: p.url, titulo: p.titulo, de: v.c.id });
  });
}
function arrastraColumna(cab, v) {
  cab.addEventListener('dragstart', m => empieza(m, { tipo: 'columna', id: v.c.id }));
}
/// Un enlace arrastrado desde otra parte: una web, la barra u otra aplicación.
const deFuera = d => d.types.includes('text/uri-list') && !d.types.includes(TIPO);

function recibe(v) {
  const { e, lista } = v,
    /// La fila que quedaría debajo, por la altura del ratón.
    debajo = y =>
      v.c.contraida
        ? null
        : [...lista.querySelectorAll('.fila')].find(f => {
            const r = f.getBoundingClientRect();
            return y < r.top + r.height / 2;
          }) || null,
    mitad = m => {
      const r = e.getBoundingClientRect();
      return m.clientX < r.left + r.width / 2;
    };
  e.addEventListener('dragover', m => {
    borraMarcas();
    if (arrastre?.tipo === 'columna') {
      m.dataTransfer.dropEffect = 'move';
      if (arrastre.id !== v.c.id) e.classList.add(mitad(m) ? 'izq' : 'der');
      return;
    }
    if (v.c.auto || !(arrastre || deFuera(m.dataTransfer))) {
      m.dataTransfer.dropEffect = 'none';
      return;
    }
    const f = debajo(m.clientY);
    (f || lista).classList.add(f ? 'aqui' : 'final');
    m.dataTransfer.dropEffect = !arrastre || copia(m) ? 'copy' : 'move';
  });
  e.addEventListener('dragleave', m => !e.contains(m.relatedTarget) && borraMarcas());
  e.addEventListener('drop', m => {
    m.preventDefault();
    const x = arrastre,
      f = debajo(m.clientY),
      c = v.c;
    // Al final de lo que se ve puede haber más sin poner todavía.
    const antes = f
      ? f.dataset.url
      : v.c.contraida
        ? null
        : (c.paginas[lista.querySelectorAll('.fila').length]?.url ?? null);
    if (x?.tipo === 'columna') {
      const i = E.columnas.findIndex(y => y.id === c.id),
        a = mitad(m) ? c.id : (E.columnas[i + 1]?.id ?? null);
      acaba();
      if (x.id !== c.id && a !== x.id) haz('columna-mueve', { id: x.id, antes: a });
      return;
    }
    if (c.auto) return acaba();
    const url = x?.url || m.dataTransfer.getData('text/uri-list').split(/\r?\n/)[0];
    if (!url || (!x && !deFuera(m.dataTransfer))) return acaba();
    const o = x && E.columnas.find(y => y.id === x.de),
      pon = de =>
        haz(
          'pagina-pon',
          { url, titulo: x?.titulo, a: c.id, de, antes },
          de === c.id ? '' : de ? `Movida a ${c.nombre}` : `Añadida a ${c.nombre}`,
        );
    acaba();
    if (o === c) return antes !== url && pon(c.id);
    if (!o || o.auto || copia(m)) return pon();
    if (m.shiftKey) return pon(o.id);
    menu(m.clientX, m.clientY, [
      { t: `Mover a ${c.nombre}`, f: () => pon(o.id) },
      { t: `Añadir y dejarla también en ${o.nombre}`, f: () => pon() },
      '-',
      { t: 'Cancelar' },
    ]);
  });
}
/// Con Ctrl (⌥ en Mac) se añade sin preguntar; con Mayús, se mueve.
const copia = m => m.ctrlKey || m.altKey;

/// El borde derecho cambia el ancho, que es el mismo para todas. Con doble clic vuelve el de serie, y con el teclado, con las flechas.
function ancho(tira, v) {
  const guarda = n => haz('inicio-vista', { ancho: n });
  let desde = null;
  tira.onpointerdown = m => {
    if (m.button) return;
    m.preventDefault();
    tira.setPointerCapture(m.pointerId);
    // Las de su izquierda crecen con ella: se reparte entre todas para que el borde siga al ratón.
    const l = E.columnas.filter(c => !c.contraida);
    desde = { x: m.clientX, w: E.vista.ancho, entre: l.indexOf(v.c) + 1 };
  };
  tira.onpointermove = m => {
    if (!desde) return;
    desde.n = Math.max(220, Math.min(520, desde.w + (m.clientX - desde.x) / desde.entre));
    document.documentElement.style.setProperty('--ancho', desde.n + 'px');
  };
  tira.onpointerup = tira.onpointercancel = () => {
    const n = desde?.n;
    desde = null;
    if (n) guarda(n);
  };
  tira.ondblclick = () => guarda(0);
  tira.onkeydown = k => {
    const n = { ArrowLeft: -20, ArrowRight: 20 }[k.key];
    if (!n) return;
    k.preventDefault();
    guarda(E.vista.ancho + n);
  };
}
