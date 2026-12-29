// Solo en la edición de Windows 7, y en todas las páginas, antes que su código: las funciones de JavaScript que Chromium ha ido trayendo desde
// el 108. Son de verdad, no un «sí» para contentar a la web. Lo que no se puede hacer desde fuera del motor no se finge: ni sintaxis ni estilos.
// `v`: la versión con la que se presenta Ruster, o 0 si a esta web se le dice la suya (honest-sites.js y learned-sites.js).
(v => {
  // Con Proxy: con su código a la vista, los detectores toman a Ruster por un robot.
  const pon = (o, k, f) => {
    if (!o || k in o) return;
    Object.defineProperty(f, 'name', { value: k, configurable: true });
    Object.defineProperty(o, k, { value: new Proxy(f, {}), writable: true, configurable: true, enumerable: false });
  };
  const A = Array.prototype,
    T = Object.getPrototypeOf(Int8Array.prototype),
    S = Set.prototype;
  const lista = o => {
    if (o == null) throw new TypeError('Cannot convert undefined or null to object');
    return A.slice.call(Array.from({ length: o.length }, (_, i) => o[i]));
  };
  pon(A, 'toReversed', function toReversed() {
    return lista(this).reverse();
  });
  pon(A, 'toSorted', function toSorted(f) {
    if (f !== undefined && typeof f !== 'function')
      throw new TypeError('The comparison function must be either a function or undefined');
    return lista(this).sort(f);
  });
  pon(A, 'toSpliced', function toSpliced(...x) {
    const l = lista(this);
    l.splice(...x);
    return l;
  });
  pon(A, 'with', function (i, v) {
    const l = lista(this),
      n = Math.trunc(i) || 0,
      k = n < 0 ? l.length + n : n;
    if (k < 0 || k >= l.length) throw new RangeError('Invalid index');
    l[k] = v;
    return l;
  });
  pon(T, 'toReversed', function toReversed() {
    return this.slice().reverse();
  });
  pon(T, 'toSorted', function toSorted(f) {
    return this.slice().sort(f);
  });
  pon(T, 'with', function (i, v) {
    const l = this.slice(),
      k = i < 0 ? l.length + i : i;
    if (k < 0 || k >= l.length) throw new RangeError('Invalid index');
    l[k] = v;
    return l;
  });
  pon(Object, 'groupBy', function groupBy(l, f) {
    const r = Object.create(null);
    let i = 0;
    for (const x of l) {
      const k = f(x, i++);
      (k in r ? r[k] : (r[k] = [])).push(x);
    }
    return r;
  });
  pon(Map, 'groupBy', function groupBy(l, f) {
    const r = new Map();
    let i = 0;
    for (const x of l) {
      const k = f(x, i++);
      r.has(k) ? r.get(k).push(x) : r.set(k, [x]);
    }
    return r;
  });
  pon(Promise, 'withResolvers', function withResolvers() {
    let resolve, reject;
    const promise = new this((s, n) => {
      resolve = s;
      reject = n;
    });
    return { promise, resolve, reject };
  });
  pon(Promise, 'try', function (f, ...x) {
    return new this(s => s(f(...x)));
  });
  pon(URL, 'canParse', function canParse(u, b) {
    try {
      return !!new URL(u, b);
    } catch {
      return false;
    }
  });
  pon(URL, 'parse', function parse(u, b) {
    try {
      return new URL(u, b);
    } catch {
      return null;
    }
  });
  pon(Array, 'fromAsync', async function fromAsync(l, f, t) {
    const r = [];
    let i = 0;
    if (l[Symbol.asyncIterator] || l[Symbol.iterator]) for await (const x of l) r.push(f ? await f.call(t, x, i++) : x);
    else
      for (; i < l.length; i++) {
        const x = await l[i];
        r.push(f ? await f.call(t, x, i) : x);
      }
    return r;
  });
  const cj = o => ({ has: x => o.has(x), keys: () => (o.keys ? o.keys() : o), size: o.size });
  pon(S, 'union', function union(o) {
    const r = new Set(this);
    for (const x of { [Symbol.iterator]: () => cj(o).keys() }) r.add(x);
    return r;
  });
  pon(S, 'intersection', function intersection(o) {
    return new Set([...this].filter(x => o.has(x)));
  });
  pon(S, 'difference', function difference(o) {
    return new Set([...this].filter(x => !o.has(x)));
  });
  pon(S, 'symmetricDifference', function symmetricDifference(o) {
    const r = new Set(this);
    for (const x of { [Symbol.iterator]: () => o.keys() }) this.has(x) ? r.delete(x) : r.add(x);
    return r;
  });
  pon(S, 'isSubsetOf', function isSubsetOf(o) {
    return [...this].every(x => o.has(x));
  });
  pon(S, 'isSupersetOf', function isSupersetOf(o) {
    for (const x of { [Symbol.iterator]: () => o.keys() }) if (!this.has(x)) return false;
    return true;
  });
  pon(S, 'isDisjointFrom', function isDisjointFrom(o) {
    return ![...this].some(x => o.has(x));
  });
  const I = Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()));
  const gen = {
    *map(f) {
      let i = 0;
      for (const x of this) yield f(x, i++);
    },
    *filter(f) {
      let i = 0;
      for (const x of this) if (f(x, i++)) yield x;
    },
    *take(n) {
      if (n > 0)
        for (const x of this) {
          yield x;
          if (--n <= 0) return;
        }
    },
    *drop(n) {
      for (const x of this)
        if (n > 0) n--;
        else yield x;
    },
    *flatMap(f) {
      let i = 0;
      for (const x of this) yield* f(x, i++);
    },
  };
  for (const k in gen) pon(I, k, gen[k]);
  pon(I, 'toArray', function toArray() {
    return [...this];
  });
  pon(I, 'forEach', function forEach(f) {
    let i = 0;
    for (const x of this) f(x, i++);
  });
  pon(I, 'some', function some(f) {
    let i = 0;
    for (const x of this) if (f(x, i++)) return true;
    return false;
  });
  pon(I, 'every', function every(f) {
    let i = 0;
    for (const x of this) if (!f(x, i++)) return false;
    return true;
  });
  pon(I, 'find', function find(f) {
    let i = 0;
    for (const x of this) if (f(x, i++)) return x;
  });
  pon(I, 'reduce', function reduce(f, ...a) {
    return [...this].reduce(f, ...a);
  });
  if (!('Iterator' in globalThis)) {
    const It = function Iterator() {};
    It.prototype = I;
    pon(It, 'from', x => {
      const i = x[Symbol.iterator] ? x[Symbol.iterator]() : x;
      return Object.prototype.isPrototypeOf.call(I, i)
        ? i
        : (function* () {
            for (;;) {
              const r = i.next();
              if (r.done) return;
              yield r.value;
            }
          })();
    });
    pon(globalThis, 'Iterator', It);
  }
  pon(AbortSignal, 'any', function any(l) {
    const c = new AbortController();
    for (const s of l) {
      if (s.aborted) {
        c.abort(s.reason);
        break;
      }
      s.addEventListener('abort', () => c.abort(s.reason), { once: true, signal: c.signal });
    }
    return c.signal;
  });
  pon(String.prototype, 'isWellFormed', function isWellFormed() {
    return !/\p{Surrogate}/u.test(this);
  });
  pon(String.prototype, 'toWellFormed', function toWellFormed() {
    return String(this).replace(/\p{Surrogate}/gu, '\ufffd');
  });
  pon(RegExp, 'escape', function escape(s) {
    return String(s)
      .replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')
      .replace(/^[0-9a-z]/i, c => '\\x' + c.charCodeAt(0).toString(16));
  });
  // Las respuestas que van llegando a trozos, como las de los chats de IA.
  const F = globalThis.ReadableStream?.prototype;
  if (F && !F[Symbol.asyncIterator]) {
    const valores = {
      values({ preventCancel = false } = {}) {
        const r = this.getReader();
        const fin = () => r.releaseLock();
        return {
          async next() {
            try {
              const x = await r.read();
              if (x.done) fin();
              return x.done ? { value: undefined, done: true } : x;
            } catch (e) {
              fin();
              throw e;
            }
          },
          async return(value) {
            if (!preventCancel) await r.cancel(value);
            fin();
            return { value, done: true };
          },
          [Symbol.asyncIterator]() {
            return this;
          },
        };
      },
    }.values;
    pon(F, 'values', valores);
    Object.defineProperty(F, Symbol.asyncIterator, { value: F.values, writable: true, configurable: true });
  }
  const U = v && globalThis.NavigatorUAData?.prototype;
  if (U) {
    // Lo mismo que dicen la cabecera y navigator.userAgent.
    const de = n => l => l && l.map(x => (x.brand === 'Chromium' ? { ...x, version: n } : x)),
      corta = de(String(v)),
      entera = de(v + '.0.0.0'),
      b = Object.getOwnPropertyDescriptor(U, 'brands');
    Object.defineProperty(U, 'brands', {
      ...b,
      get: new Proxy(b.get, { apply: (f, t, a) => corta(Reflect.apply(f, t, a)) }),
    });
    U.toJSON = new Proxy(U.toJSON, {
      apply: (f, t, a) => {
        const r = Reflect.apply(f, t, a);
        return { ...r, brands: corta(r.brands) };
      },
    });
    U.getHighEntropyValues = new Proxy(U.getHighEntropyValues, {
      apply: async (f, t, a) => {
        const r = { ...(await Reflect.apply(f, t, a)) };
        r.brands = corta(r.brands);
        if (r.fullVersionList) r.fullVersionList = entera(r.fullVersionList);
        if (r.uaFullVersion) r.uaFullVersion = v + '.0.0.0';
        if (r.platformVersion && r.platform === 'Windows') r.platformVersion = '10.0.0';
        return r;
      },
    });
  }
  // eslint-disable-next-line no-undef -- el número lo pone adapt.py
})(__VERSION__);
