// Red final: si aun así sale un cartel que acusa de llevar un bloqueador, se quita. Se reconoce por lo que dice, no por la web.
// Va dentro de cosmetic.js, que le da `suelta`.
const llano = t =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019]/g, "'");
// Sin tildes: español, catalán, inglés, francés, alemán, italiano, portugués y ruso. Tiene que nombrar el bloqueador y decir qué hacer con él.
const ACUSA = (() => {
  const B =
      '(ad[ -]?block\\w*|adb\\b|ad[ -]?blocker|ublock|bloque(ador|o|adores)( de (los )?(anuncios|publicidad))|blo(que|qui)a(dor)? (d.anuncis|de publicitat)|bloqueador(es)?\\b(?! de (luz|sonido|llamadas|puertas?|ruedas?))|bloqueur\\w* de pub\\w*|werbeblocker|blocco (degli annunci|della pubblicit)|blocca ?(annunci|pubblicit)\\w*|bloqueador de anuncios|adblocker|блокировщик[а-я]*)',
    Q =
      '(desactiv\\w*|desh?abilit\\w*|inhabilit\\w*|disabl\\w*|turn(ed)? (it )?off|paus[ae]\\w*|white-?list\\w*|allow-?list\\w*|list[ae]s? (blanca|blanche|bianca|branca)|detect\\w*|utilizas?|usando|using|utiliza\\w*|permit[ea]\\w*|deaktivier\\w*|ausschalten|erkannt|disattiv\\w*|rilevat\\w*|(от|вы)ключ[а-я]*)',
    r = new RegExp(`${B}[^]{0,120}?${Q}|${Q}[^]{0,120}?${B}`, 'i');
  return t => r.test(llano(t));
})();
// Lo que solo dice el propio cartel, para el que va metido entre el contenido y con nombres al azar.
const SEGURO = new RegExp(
  [
    'bloqueador(es)? de (anuncios|publicidad) (detectado|activ)',
    'hemos detectado .{0,50}bloqueador',
    '(parece|vemos|creemos) que (estas?|tienes?|usas?|utilizas?|esta) .{0,40}bloqueador',
    'ad ?-?block(er)? (has been |was |is )?detected',
    "(we('ve| have)? (have )?(detected|noticed)|it (looks|seems) like|looks like) .{0,50}ad ?-?block",
    '(disable|turn off|pause) your ad ?-?block',
    'desactiva (tu|el) (bloqueador|ad ?-?block)',
    'bloqueur de pub\\w* (detecte|active)',
    '(adblocker|werbeblocker) (erkannt|aktiv)',
  ].join('|'),
  'i',
);
const SUYO = /ad[-_]?b(lock|d)|adblk|unblock|anti-?ad|blockad|ablock/i,
  CON_TEXTO = 'article,[role=article],[itemprop=articleBody],[contenteditable]',
  // Lo que escribe la gente en foros y comentarios, y los titulares.
  DE_GENTE =
    'h1,a,p,li,td,blockquote,[class*=comment],[class*=message],[class*=post],[class*=entry],[id*=comment],[id*=post]';
let carteles = 0,
  sombras = [],
  sombrasMiradas = 0;
const raiz = e => !e || e === document.body || e === document.documentElement,
  nombres = e => e.id + ' ' + (e.getAttribute('class') || ''),
  padre = e => e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null);
const quitaCartel = c => {
  c.style.setProperty('display', 'none', 'important');
  carteles++;
  if (c.tagName === 'DIALOG')
    try {
      c.close();
    } catch {}
  // El velo oscuro que lo acompañaba: vacío, fijo y del tamaño de la pantalla.
  for (const v of document.querySelectorAll('body>div,body>section,body>aside')) {
    const r = v.getBoundingClientRect();
    if (
      r.width >= innerWidth * 0.95 &&
      r.height >= innerHeight * 0.95 &&
      getComputedStyle(v).position === 'fixed' &&
      !(v.innerText || '').trim() &&
      !v.querySelector('img,video,canvas,iframe,input,svg')
    )
      v.style.setProperty('display', 'none', 'important');
  }
  for (const t of [50, 800]) setTimeout(suelta, t);
};
/// La caja que hay que quitar para que se vaya ese texto, o nada si no es un cartel.
const cajaDe = nodo => {
  const suya = nodo.parentElement;
  let mio = null;
  if (!suya || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TEXTAREA)$/.test(suya.tagName)) return null;
  if (!suya.checkVisibility?.({ visibilityProperty: true }) || suya.closest(CON_TEXTO)) return null;
  // Hacia arriba: lo que flota sobre la página, o lo que la propia web llama «adblock».
  for (let e = suya; !raiz(e); e = padre(e)) {
    const s = getComputedStyle(e);
    if (
      /fixed|sticky/.test(s.position) ||
      e.tagName === 'DIALOG' ||
      (s.position === 'absolute' && +s.zIndex > 99) ||
      SUYO.test(nombres(e))
    )
      mio = e;
  }
  // Sin flotar ni llamarse así: la caja más grande que no lleva nada más que el aviso.
  if (!mio && nodo.data.length < 400 && SEGURO.test(llano(nodo.data)) && !suya.closest(DE_GENTE))
    for (let e = suya; !raiz(e); e = e.parentElement) {
      if ((e.innerText || '').trim().length >= 900 || e.querySelector('nav,main,article,form,h1')) break;
      mio = e;
    }
  return mio;
};
const textoDe = e => {
  const dentro = [e, ...e.querySelectorAll('*')]
    .slice(0, 200)
    .flatMap(x => (x.shadowRoot ? [...x.shadowRoot.children].map(y => y.innerText || '') : []));
  return [e.innerText || '', ...dentro].join(' ').trim();
};
const descuelga = () => {
  if (!M || !document.body || carteles > 20) return;
  // En un marco de otra empresa: desde dentro se reconoce, y se avisa a la página de fuera para que quite el marco.
  if (window !== top) {
    const x = (document.body.innerText || '').trim();
    if (x.length < 21 || x.length > 2499 || innerWidth <= 200 || innerHeight <= 80) return;
    if (!ACUSA(x) || document.querySelector('article')) return;
    carteles = 99;
    return parent.postMessage('cartel', '*');
  }
  if (!sombrasMiradas || performance.now() - sombrasMiradas > 3000) {
    sombrasMiradas = performance.now();
    sombras = [...document.querySelectorAll('body>*,body>*>*')].filter(e => e.shadowRoot);
  }
  const vistas = new Set();
  let n = 0;
  for (const r of [document.body, ...sombras.map(e => e.shadowRoot)]) {
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
    while (n++ < 20000 && w.nextNode()) {
      const t = w.currentNode.data;
      if (t.length < 5 || !/block|bloq|blocc|блок/i.test(t)) continue;
      const c = cajaDe(w.currentNode);
      if (!c || vistas.has(c)) continue;
      vistas.add(c);
      const x = textoDe(c);
      if (x.length <= 2500 && ACUSA(x) && !c.querySelector('main,article,input[type=password]')) quitaCartel(c);
    }
  }
};
// El aviso de un marco solo se atiende si flota sobre la página: a nadie más le sirve de nada mandarlo.
if (M)
  addEventListener('message', ev => {
    if (ev.data !== 'cartel' || carteles > 20) return;
    for (const f of document.querySelectorAll('iframe')) {
      if (f.contentWindow !== ev.source) continue;
      let mio = null;
      for (let e = f; !raiz(e); e = e.parentElement)
        if (/fixed|sticky/.test(getComputedStyle(e).position) || e.tagName === 'DIALOG') mio = e;
      if (mio) quitaCartel(mio);
    }
  });
