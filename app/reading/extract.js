// Saca el artículo de la página. Corre en un mundo aparte, detrás de Readability, y sobre una copia: la web no lo ve ni lo nota.
// Lo que devuelve sigue siendo de la web: article.js decide qué pasa.
(() => {
  const doc = document.cloneNode(true),
    vivas = document.querySelectorAll('img'),
    copias = doc.querySelectorAll('img');
  // La que se está viendo de verdad, de todas las que ofrezca la página.
  if (vivas.length === copias.length)
    vivas.forEach((v, i) => {
      if (v.naturalWidth > 2 && /^https?:/.test(v.currentSrc)) {
        copias[i].setAttribute('src', v.currentSrc);
        copias[i].removeAttribute('srcset');
        copias[i]
          .closest('picture')
          ?.querySelectorAll('source')
          .forEach(s => s.remove());
      }
    });
  // eslint-disable-next-line no-undef -- va delante, en el mismo trozo.
  const r = new Readability(doc, { serializer: x => x, maxElemsToParse: 60000 }).parse();
  if (!r?.content) return null;
  // El de la pestaña suele llevar detrás el nombre de la web.
  const limpio = document.title.replace(/\s+/g, ' ').trim(),
    h1 = [...document.querySelectorAll('h1')]
      .map(h => h.textContent.replace(/\s+/g, ' ').trim())
      .find(t => t.length * 2 > limpio.length && limpio.includes(t));
  const DE = ['href', 'src', 'alt', 'width', 'height', 'colspan', 'rowspan', 'start', 'lang', 'dir'];
  let cortado = false;
  const saca = (n, fondo) => {
    const l = [];
    for (const x of n.childNodes) {
      if (x.nodeType === 3) l.push(x.data);
      if (x.nodeType !== 1) continue;
      const a = {};
      for (const k of DE) if (x.hasAttribute(k)) a[k] = x.getAttribute(k);
      if (a.src || a.href)
        for (const k of ['src', 'href'])
          try {
            if (a[k]) a[k] = new URL(a[k], document.baseURI).href;
          } catch {
            delete a[k];
          }
      if (fondo > 90) cortado = true;
      else l.push([x.localName, a, saca(x, fondo + 1)]);
    }
    return l;
  };
  return {
    titulo: h1 || r.title,
    autor: r.byline,
    sitio: r.siteName,
    lang: r.lang || document.documentElement.lang,
    dir: r.dir,
    cuerpo: saca(r.content, 0),
    cortado,
  };
})();
