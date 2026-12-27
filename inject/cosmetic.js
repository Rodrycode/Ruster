// Qué huecos se esconden, con el criterio de Brave: nunca algo que lleve contenido de la propia web.
{
  const M = window.webkit?.messageHandlers?.rusterEscudo,
    YO = location.hostname;
  const pide = o => M.postMessage(JSON.stringify({ u: location.href, ...o })).then(JSON.parse);
  const sitio = h => h.split('.').slice(-2).join('.'),
    marca = h => {
      const m = h.split('.').slice(-2)[0] || '';
      return m.length > 3 ? m : '';
    };
  const suya = h => sitio(h) === sitio(YO) || (marca(h) && marca(h) === marca(YO));
  const deQuien = u => {
    try {
      u = new URL(u, location.href);
      return /^http/.test(u.protocol) ? suya(u.hostname) : null;
    } catch {
      return null;
    }
  };
  // En los buscadores los anuncios son contenido propio: ahí no hay indulto y se quita el bloque entero.
  let entera = false;
  const propio = e => {
    if (entera) return false;
    if (/^(google_ads_iframe_|div-gpt-ad|adfox_)/.test(e.id)) return false;
    let ajeno = false,
      n = 0;
    for (const x of [e, ...e.querySelectorAll('[src]')]) {
      const s = x.currentSrc || x.getAttribute?.('src');
      if (!s || x.tagName === 'SCRIPT') continue;
      const q = deQuien(s);
      if (q) return true;
      if (q === false) ajeno = true;
      if (++n > 60) break;
    }
    if (ajeno) return false;
    let palabras = 0;
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (w.nextNode() && palabras < 6)
      if (!/^(SCRIPT|STYLE|NOSCRIPT)$/.test(w.currentNode.parentNode?.tagName))
        palabras += (w.currentNode.data.match(/\S+/g) || []).length;
    return palabras > 5;
  };
  // Una regla que se lleva media web no está quitando un anuncio. Vale para todas, también las que van con nombre y apellidos:
  // o el bloque trae muchas fotos o enlaces de la propia web, o sin él la página se queda vacía (los avisos que son la página entera).
  const texto = e => {
    let n = 0;
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    while (w.nextNode() && n < 60000)
      if (!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(w.currentNode.parentNode?.tagName))
        n += w.currentNode.data.trim().length;
    return n;
  };
  const perdonados = new Set();
  let miradas = 0,
    ultima = 0;
  const perdona = () => {
    // Pocas veces y espaciadas: en una web que cambia sin parar esto no puede costar nada.
    const ya = performance.now(),
      completa = document.readyState === 'complete';
    if (entera || !document.body || miradas > 12 || ya - ultima < 1000) return false;
    ultima = ya;
    miradas++;
    const reglas = [...new Set([...fijos, ...activos])].filter(s => !perdonados.has(s)),
      total = texto(document.body),
      grandes = [];
    for (let i = 0; i < reglas.length; i += 200) {
      const g = reglas.slice(i, i + 200);
      for (const e of busca(g)) {
        if (e.childElementCount < 1 || (e.textContent || '').length < 200) continue;
        const n = texto(e);
        if (n < 200 || n < total * 0.4) continue;
        let q = 0,
          mal = e === document.body || e === document.documentElement;
        // Trae muchas fotos o titulares con enlace: es la web, no un anuncio.
        if (!mal && n >= 1500)
          for (const _ of e.querySelectorAll('a[href] img, article, h2 a[href], h3 a[href]'))
            if (++q >= 12) {
              mal = true;
              break;
            }
        // Sin él no queda nada: el aviso es la página entera.
        if (!mal && completa && window === top && total - n <= 80)
          mal = ![...document.querySelectorAll('input,textarea,select,img,video,canvas,iframe,svg')]
            .slice(0, 200)
            .some(x => !e.contains(x) && x.checkVisibility?.() && x.getBoundingClientRect().width > 40);
        if (mal) grandes.push([e, g]);
      }
    }
    let cambia = false;
    for (const [e, g] of grandes)
      for (const s of g)
        try {
          if (e.matches(s)) {
            perdonados.add(s);
            cambia = true;
          }
        } catch {}
    return cambia;
  };
  // Una ventana que solo traía un anuncio se queda vacía, tapando la página. Se cierra con Escape: así la quita la propia web y deja todo en su sitio.
  const HUECO = '[id*="gpt-ad"],[id^="google_ads"],ins.adsbygoogle';
  const cierraVacias = () => {
    for (const e of document.querySelectorAll('[role="dialog"],[aria-modal="true"]')) {
      const seVe = x => x.checkVisibility?.({ visibilityProperty: true, opacityProperty: true });
      if (!seVe(e) || !e.querySelector(HUECO) || e.innerText.trim()) continue;
      const algo = [...e.querySelectorAll('img,video,canvas,iframe,input,textarea,select')].some(
        x => seVe(x) && x.getBoundingClientRect().width > 40,
      );
      if (algo) continue;
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true, cancelable: true }),
      );
      return;
    }
  };
  // Un aviso que se quita puede dejar la página sin poder bajar. Si está bloqueada, hay más abajo y nada encima que lo explique, se suelta.
  const suelta = () => {
    const h = document.documentElement,
      b = document.body;
    if (window !== top || !b || document.readyState !== 'complete') return;
    // De fondo no se sabe qué la tapa: si no se ha mirado nunca mide cero, y parecería que no hay ningún aviso.
    if (document.hidden || !innerWidth || !innerHeight) return;
    cierraVacias();
    const fija = e => /hidden|clip/.test(getComputedStyle(e).overflowY),
      // Algunos gestores de cookies, además, clavan la página entera en su sitio.
      clavada = getComputedStyle(b).position === 'fixed' && b.offsetHeight > innerHeight + 400;
    if (!fija(h) && !fija(b) && !clavada) return;
    if (Math.max(h.scrollHeight, b.scrollHeight) < innerHeight + 400) return;
    if (document.querySelector('dialog[open]')) return;
    // La cabecera de la web, una barra de abajo o una franja estrecha no es lo que la bloquea.
    const barra = e => {
      const r = e.getBoundingClientRect(),
        alBorde = r.top <= 0 || r.bottom >= innerHeight;
      return r.width >= innerWidth * 0.9 && r.height < innerHeight * (alBorde ? 0.5 : 0.2);
    };
    for (const x of [0.2, 0.5, 0.8])
      for (const y of [0.25, 0.5, 0.75])
        for (
          let e = document.elementFromPoint(innerWidth * x, innerHeight * y);
          e && e !== b && e !== h;
          e = e.parentElement
        )
          if (getComputedStyle(e).position === 'fixed' && !barra(e)) return;
    for (const e of [h, b]) if (fija(e)) e.style.setProperty('overflow-y', 'auto', 'important');
    if (clavada) b.style.setProperty('position', 'static', 'important');
  };
  // En el ordenador la pone el navegador por fuera (preload.js): la web no la ve en su lista de estilos ni la puede quitar.
  const deFuera = typeof hojaPropia === 'undefined' ? null : hojaPropia;
  let hoja = null;
  try {
    if (!deFuera) hoja = new CSSStyleSheet();
    if (!document.adoptedStyleSheets) hoja = null;
  } catch {}
  const estilo = deFuera || hoja ? null : document.createElement('style'); // Safari anterior a 16.4
  const fijos = [],
    activos = new Set(),
    vistos = new Set();
  let puesta = false;
  // Un cuadro de un píxel, o muy lejos de la pantalla, no es un anuncio: es un cebo para ver si alguien lo esconde.
  // Se deja como está, y lo decide la propia regla: la web puede mirarlo nada más ponerlo.
  const CEBO = ['', ' ']
    .flatMap(e => [
      `[style*="width:${e}1px"][style*="height:${e}1px"]`,
      ...['left', 'top'].flatMap(l => ['-999', '-1000', '-5000'].map(n => `[style*="${l}:${e}${n}"]`)),
    ])
    .map(s => `:not(${s})`)
    .join('');
  const pinta = () => {
    const css = [...new Set([...fijos, ...activos])]
      .filter(s => !perdonados.has(s))
      .map(s => s + (activos.has(s) && !entera ? CEBO : '') + '{display:none!important}')
      .join('\n');
    if (deFuera) return deFuera.pinta(css);
    if (estilo) {
      estilo.textContent = css;
      if (!estilo.isConnected) (document.head || document.documentElement)?.append(estilo);
      return;
    }
    hoja.replaceSync(css);
    if (!puesta || !document.adoptedStyleSheets.includes(hoja)) {
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, hoja];
      puesta = true;
    }
  };
  const busca = l => {
    try {
      return document.querySelectorAll(l.join(','));
    } catch {
      return l.length < 2 ? [] : [...busca(l.slice(0, l.length >> 1)), ...busca(l.slice(l.length >> 1))];
    }
  };
  const repasa = l => {
    let cambia = false;
    for (let i = 0; i < l.length; i += 200) {
      const g = l.slice(i, i + 200);
      for (const e of busca(g))
        if (propio(e))
          for (const s of g)
            try {
              if (activos.has(s) && e.matches(s)) cambia = activos.delete(s);
            } catch {}
    }
    return cambia;
  };
  const pon = l => {
    l = l.filter(s => !vistos.has(s));
    if (!l.length) return;
    l.forEach(s => {
      vistos.add(s);
      activos.add(s);
    });
    repasa(l);
    pinta();
  };
  __CARTELES__;
  if (M)
    pide({ t: 'web' })
      .then(r => {
        if (r.apagado) return;
        entera = !!r.entera;
        fijos.push(...r.fijos);
        if (fijos.length) pinta();
        // En un marco de otra web no hay nada propio que mirar.
        if (window !== top && !(document.referrer && deQuien(document.referrer))) {
          for (const t of [800, 2500, 6000]) setTimeout(descuelga, t);
          return;
        }
        pon(r.criba);
        let reloj = 0,
          repaso = 0,
          cartel = 0;
        const nombres = new Set(),
          nuevos = { c: [], i: [] };
        const apunta = e => {
          if (e.id && typeof e.id === 'string' && !nombres.has('#' + e.id)) {
            nombres.add('#' + e.id);
            nuevos.i.push(e.id);
          }
          for (const c of e.classList || [])
            if (!nombres.has(c)) {
              nombres.add(c);
              nuevos.c.push(c);
            }
        };
        const envia = () => {
          reloj = 0;
          if (!r.genericas || (!nuevos.c.length && !nuevos.i.length)) return;
          const p = { t: 'nombres', c: nuevos.c.splice(0), i: nuevos.i.splice(0) };
          pide(p).then(x => pon(x.criba));
        };
        // Un hueco puede llenarse después con algo de la web: se vuelve a mirar.
        const luego = () => {
          repaso = 0;
          const a = activos.size && repasa([...activos]),
            b = perdona();
          if (a || b) pinta();
        };
        const todo = () => {
          document.querySelectorAll('[class],[id]').forEach(apunta);
          envia();
        };
        new MutationObserver(l => {
          for (const m of l) {
            if (m.type === 'attributes') apunta(m.target);
            else
              for (const n of m.addedNodes)
                if (n.nodeType === 1) {
                  apunta(n);
                  if (n.firstElementChild) n.querySelectorAll('[class],[id]').forEach(apunta);
                }
          }
          reloj ||= setTimeout(envia, 60);
          repaso ||= setTimeout(luego, 1500);
          cartel ||= setTimeout(() => {
            cartel = 0;
            descuelga();
          }, 400);
        }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
        todo();
        addEventListener('DOMContentLoaded', luego);
        const mirar = () => {
          for (const t of [300, 3000]) setTimeout(descuelga, t);
        };
        // En una página ligera, «load» puede haber pasado ya cuando contesta el escudo.
        if (document.readyState === 'complete') mirar();
        addEventListener('load', () => {
          mirar();
          luego();
          setTimeout(luego, 1200);
          if (entera) return;
          for (const t of [2500, 5000, 10000, 20000]) setTimeout(suelta, t);
          // Muchos avisos esperan a que se mire la pestaña para salir y bloquearla, cuando esos intentos ya han pasado.
          document.addEventListener('visibilitychange', () => {
            if (!document.hidden) for (const t of [300, 1500, 4000]) setTimeout(suelta, t);
          });
        });
      })
      .catch(() => {});
}
