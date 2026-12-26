// Que la web no note el escudo. Va en el mundo de la página, y solo en el ordenador.
// `sin(true)` quita un momento nuestra hoja de estilo y `sin(false)` la vuelve a poner.
const NOMBRE = /ad|ban|spons|promo|pub|commerc|affil|track|teads|taboola|outbrain/i,
  sabido = new WeakMap();
let veces = 0;
const P = HTMLElement.prototype,
  E = Element.prototype,
  de = (o, k) => Object.getOwnPropertyDescriptor(o, k),
  llama = (f, e, ...a) => Reflect.apply(f, e, a);
const oh = de(P, 'offsetHeight').get,
  op = de(P, 'offsetParent').get,
  caja = E.getBoundingClientRect,
  cajas = E.getClientRects,
  estilo = window.getComputedStyle;
const mide = {};
for (const [o, l] of [
  [P, ['offsetHeight', 'offsetWidth', 'offsetTop', 'offsetLeft', 'offsetParent']],
  [E, ['clientHeight', 'clientWidth', 'scrollHeight', 'scrollWidth']],
])
  for (const k of l) mide[k] = [o, de(o, k).get];
// Un cebo es un cuadro con nombre de anuncio que la web se pone a sí misma para ver si alguien lo esconde.
// Devuelve lo que mediría sin el escudo. Solo si no ocupa sitio, por diminuto o por estar fuera de la pantalla:
// decir que un anuncio de verdad sigue ahí descolocaría la página.
const cebo = e => {
  if (!(e instanceof HTMLElement) || !e.isConnected || e.childElementCount > 3) return null;
  const ya = sabido.get(e);
  if (ya && performance.now() - ya.t < 1500) return ya.r;
  const nombre = x => x.id + ' ' + x.getAttribute('class');
  if (!NOMBRE.test(nombre(e)) && !(e.parentElement && NOMBRE.test(nombre(e.parentElement)))) return null;
  if ((e.textContent || '').trim().length > 40 || veces > 150) return null;
  let r = null;
  veces++;
  sin(true);
  try {
    const c = llama(caja, e),
      s = llama(estilo, window, e),
      fuera = c.right <= 0 || c.bottom + scrollY <= 0 || c.left >= innerWidth + 500;
    if (
      s.display !== 'none' &&
      (c.height <= 12 || c.width <= 12 || fuera || s.opacity === '0' || s.visibility === 'hidden')
    ) {
      r = { c, cs: llama(cajas, e), s: {} };
      for (const k in mide) r[k] = llama(mide[k][1], e);
      for (const k of ['display', 'visibility', 'height', 'width', 'opacity', 'position']) r.s[k] = s[k];
    }
  } catch {
  } finally {
    sin(false);
  }
  sabido.set(e, { t: performance.now(), r });
  return r;
};
const oculto = e => {
  try {
    return llama(op, e) === null && llama(caja, e).width === 0 && llama(oh, e) === 0;
  } catch {
    return false;
  }
};
const siCebo = e => (oculto(e) ? cebo(e) : null);
// Un Proxy de la función de siempre: preguntada por su código, sigue diciendo que es del navegador.
const pon = (o, k, f) => {
  const d = de(o, k),
    q = d.get ? 'get' : 'value';
  const apply = (t, e, a) => {
    const v = Reflect.apply(t, e, a);
    try {
      return f(v, e, a);
    } catch {
      return v;
    }
  };
  Object.defineProperty(o, k, { ...d, [q]: new Proxy(d[q], { apply }) });
};
for (const k in mide)
  pon(mide[k][0], k, (v, e) => {
    const r = v ? null : siCebo(e);
    return r ? r[k] : v;
  });
pon(E, 'getBoundingClientRect', (v, e) => (v.width || v.height ? v : siCebo(e)?.c || v));
pon(E, 'getClientRects', (v, e) => (v.length ? v : siCebo(e)?.cs || v));
if (E.checkVisibility) pon(E, 'checkVisibility', (v, e) => v || !!siCebo(e));
pon(window, 'getComputedStyle', (v, _, a) => {
  const r = a[1] || v.display !== 'none' ? null : cebo(a[0]);
  if (!r) return v;
  const get = (t, k) => {
    if (Object.hasOwn(r.s, k)) return r.s[k];
    if (k === 'getPropertyValue') return n => (Object.hasOwn(r.s, n) ? r.s[n] : t.getPropertyValue(n));
    const x = Reflect.get(t, k, t);
    return typeof x === 'function' ? x.bind(t) : x;
  };
  return new Proxy(v, { get });
});
// A lo cortado se le contesta desde otra dirección: que tampoco se vea ese cambio.
const PIEZA = /^ruster-pieza:/,
  pedida = new WeakMap(),
  R = Response.prototype,
  X = XMLHttpRequest.prototype,
  RU = de(R, 'url').get;
const abs = u => {
  try {
    return new URL(typeof u === 'object' && u && 'url' in u ? u.url : u, document.baseURI).href;
  } catch {
    return '';
  }
};
pon(window, 'fetch', (v, _, a) => {
  const u = abs(a[0]);
  return v.then(r => {
    if (PIEZA.test(llama(RU, r))) pedida.set(r, u);
    return r;
  });
});
pon(R, 'url', (v, r) => (PIEZA.test(v) ? pedida.get(r) || '' : v));
pon(R, 'redirected', (v, r) => v && !PIEZA.test(llama(RU, r)));
pon(X, 'open', (v, x, a) => {
  pedida.set(x, abs(a[1]));
  return v;
});
pon(X, 'responseURL', (v, x) => (PIEZA.test(v) ? pedida.get(x) || '' : v));
