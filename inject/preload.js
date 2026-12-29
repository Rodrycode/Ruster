// Lo que Ruster añade a cada página, en un mundo aparte que la página no puede tocar. Lo monta scripts/inject.mjs.
const { ipcRenderer, contextBridge, webFrame } = require('electron');
const mundo = (func, args = []) => {
  try {
    contextBridge.executeInMainWorld({ func, args });
  } catch (e) {
    console.warn(e);
  }
};
// Lo que pide el modo lectura (app/reading/reader.js), en otro mundo aparte. Desde fuera, el motor espera a que cargue hasta la última imagen.
if (window === top)
  ipcRenderer.on('dentro', (_, id, code) => {
    const fin = r => ipcRenderer.send('dentro', id, r);
    webFrame.executeJavaScriptInIsolatedWorld(4243, [{ code }]).then(fin, () => fin(null));
  });
if (location.protocol === 'ruster:') {
  // El modo lectura enseña lo de una web: solo tiene lo suyo, y nada de los ajustes.
  if (location.hostname === 'lectura')
    contextBridge.exposeInMainWorld('ruster', { lectura: (o, x) => ipcRenderer.invoke('lectura', o, x) });
  else
    contextBridge.exposeInMainWorld('ruster', {
      di: (o, x) => ipcRenderer.invoke('pagina', o, x),
      oye: f => {
        ipcRenderer.on('pagina', (_, d) => f(d));
      },
    });
} else if (location.origin === 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai') {
  mundo(__PDF__, [(o, x) => ipcRenderer.invoke('pdf', o, x)]);
} else if (/^https?:$/.test(location.protocol)) {
  const huesped = location.hostname;
  // Los retoques de las listas, antes que el código de la página. Así no los frena la política de seguridad de la web.
  {
    const g = ipcRenderer.sendSync('con-escudo', 'guion');
    if (g && typeof g === 'string') webFrame.executeJavaScript(g).catch(() => {});
  }
  // Lo que se cambia aquí va con bind() o Proxy: con su código a la vista, los detectores toman a Ruster por un robot.
  mundo(() => {
    Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', {
      get: (() => true).bind(),
      configurable: true,
      enumerable: true,
    });
  });
  // Las voces de Linux son para leer en voz alta desde Ruster. Una web no necesita la lista, y serviría para reconocer el equipo.
  if (process.platform === 'linux')
    mundo(() => {
      const P = window.SpeechSynthesis?.prototype;
      if (P) P.getVoices = new Proxy(P.getVoices, { apply: (f, t, a) => (Reflect.apply(f, t, a), []) });
    });
  // Lo mismo que dice la cabecera: a qué webs, en app/network/honest-sites.js y learned-sites.js.
  if (ipcRenderer.sendSync('con-escudo', 'sincera'))
    mundo(
      (v, c) => {
        const u = navigator.userAgent
          .replace(/Chrome\/\S+/, `Chrome/${c}`)
          .replace(/ Safari\//, ` Electron/${v} Safari/`);
        Object.defineProperty(Navigator.prototype, 'userAgent', {
          get: (() => u).bind(),
          configurable: true,
          enumerable: true,
        });
      },
      [process.versions.electron, process.versions.chrome],
    );
  // window.close() no llega a la ventana en Electron cuando la vista es nuestra.
  if (window === top)
    mundo(
      c => {
        const o = window.close;
        window.close = (() => {
          c();
          try {
            o.call(window);
          } catch {}
        }).bind();
      },
      [() => ipcRenderer.send('cierrate')],
    );
  // Electron solo sabe contestar sí o no: lo que aún no se ha preguntado salía como denegado, y algunas webs ya ni lo pedían.
  if (isSecureContext)
    mundo(
      sinDecidir => {
        const cambia = (o, k, de, nombre) => {
          const d = o && Object.getOwnPropertyDescriptor(o, k);
          if (!d?.get) return;
          d.get = new Proxy(d.get, {
            apply(f, t, a) {
              const r = Reflect.apply(f, t, a);
              return r === 'denied' && sinDecidir(nombre || String(t.name)) ? de : r;
            },
          });
          Object.defineProperty(o, k, d);
        };
        cambia(window.PermissionStatus?.prototype, 'state', 'prompt');
        cambia(window.Notification, 'permission', 'default', 'notifications');
      },
      [k => ipcRenderer.sendSync('con-escudo', { permiso: k }) === true],
    );
  if (isSecureContext && process.platform !== 'win32')
    mundo(
      (pide, fin, movil, aqui) => {
        __PASSKEYS__;
      },
      [
        (id, crea, o) => ipcRenderer.invoke('passkey', id, crea, o),
        id => ipcRenderer.send('passkey-fin', id),
        () => ipcRenderer.invoke('passkey-movil'),
        () => ipcRenderer.invoke('passkey-aqui'),
      ],
    );
  // Chromium sin Chrome no trae prompt(): se pone aquí, y espera la respuesta como el de siempre.
  mundo(
    p => {
      window.prompt = ((t = '', v = '') => p(String(t), String(v))).bind();
    },
    [(t, v) => ipcRenderer.sendSync('prompt', t, v)],
  );
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(huesped) && ipcRenderer.sendSync('con-escudo'))
    mundo(() => {
      __YOUTUBE__;
    });
  if (/^(open\.spotify|(www\.)?netflix)\.com$/.test(huesped) && ipcRenderer.sendSync('con-escudo', 'medios'))
    mundo(() => {
      __MEDIOS__;
    });
  // La página de Google que pide elegir las cookies antes de entrar: se rechazan todas. El botón se conoce por lo que manda, no por el idioma.
  if (
    window === top &&
    /^consent\.(google\.|youtube\.com$)/.test(huesped) &&
    ipcRenderer.sendSync('con-escudo', 'rechaza') === true
  )
    addEventListener(
      'DOMContentLoaded',
      () => {
        const f = document.querySelector('form[action$="/save"] input[name=set_eom][value=true]')?.form,
          b = f?.querySelector('button, input[type=submit]');
        // Si vuelve a salir enseguida es que no se guarda (sin cookies, por ejemplo): se deja a quien navega, sin dar vueltas.
        try {
          if (!b || Date.now() - sessionStorage.rusterRechazo < 60000) return;
          sessionStorage.rusterRechazo = Date.now();
        } catch {
          return;
        }
        b.click();
      },
      { once: true },
    );
  /// La hoja de estilo del escudo, puesta por el navegador.
  const hojaPropia = {
    css: '',
    clave: null,
    pon(x) {
      const antes = this.clave;
      this.clave = x ? webFrame.insertCSS(x, { cssOrigin: 'user' }) : null;
      if (antes) webFrame.removeInsertedCSS(antes);
    },
    pinta(x) {
      if (x !== this.css) this.pon((this.css = x));
    },
  };
  __VISUAL__;
  // Con el escudo apagado, como en bancos y pagos, no se toca nada. Dentro de un captcha tampoco: ahí miran justo esto.
  if (
    !/captcha|arkoselabs|challenges\.cloudflare|perimeterx|px-cloud|awswaf/i.test(huesped + location.pathname) &&
    ipcRenderer.sendSync('con-escudo') === true
  )
    mundo(
      sin => {
        __DISIMULO__;
      },
      [x => hojaPropia.pon(x ? '' : hojaPropia.css)],
    );
  __ENLACES__;
  {
    // Una imagen ajena bloqueada deja un marco roto: se quita el hueco. Si la web pone otra, vuelve.
    const S = h => h.split('.').slice(-2).join('.');
    addEventListener(
      'error',
      e => {
        const t = e.target;
        if (!t || t.tagName !== 'IMG' || (!t.currentSrc && !t.src)) return;
        try {
          if (S(new URL(t.currentSrc || t.src).hostname) === S(location.hostname)) return;
        } catch {
          return;
        }
        const a = t.style.display;
        t.style.setProperty('display', 'none', 'important');
        t.addEventListener(
          'load',
          () => {
            t.style.display = a;
          },
          { once: true },
        );
      },
      true,
    );
    // Las cortadas llegan como un punto transparente, para que la web no note el corte: también dejan hueco.
    // En el documento, porque el «load» de una imagen no llega a la ventana.
    const puntos = new WeakMap();
    document.addEventListener(
      'load',
      e => {
        const t = e.target;
        if (t?.tagName !== 'IMG') return;
        const punto = t.naturalWidth === 1 && t.naturalHeight === 1;
        if (puntos.has(t) && !punto) {
          t.style.display = puntos.get(t);
          puntos.delete(t);
        }
        if (!punto || puntos.has(t) || t.offsetHeight <= 40 || t.offsetWidth <= 40) return;
        try {
          if (S(new URL(t.currentSrc).hostname) === S(location.hostname)) return;
        } catch {
          return;
        }
        puntos.set(t, t.style.display);
        t.style.setProperty('display', 'none', 'important');
      },
      true,
    );
  }
  __FLOTANTE__;
  __TRADUCIR__;
  __FRAUDE__;
  // Contraseñas. Se rellenan al entrar en el campo, no solas: así un guion colado en la página no puede leerlas.
  if (window === top) {
    const visible = i => i && !i.disabled && !i.readOnly && i.getClientRects().length > 0;
    /// Solo los campos que se ven: hay webs que esconden otros para llevarse más datos.
    const seVe = i => {
      if (!visible(i) && !(i.matches('select') && !i.disabled && i.getClientRects().length)) return false;
      if (i.checkVisibility && !i.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      const r = i.getBoundingClientRect(),
        x = r.left + scrollX,
        y = r.top + scrollY;
      if (r.width < 12 || r.height < 8 || x + r.width <= 0 || y + r.height <= 0) return false;
      if (x >= Math.max(document.documentElement.scrollWidth, innerWidth)) return false;
      let opaco = 1;
      for (let e = i; e; e = e.parentElement) {
        const s = getComputedStyle(e),
          c = e.getBoundingClientRect();
        opaco *= +s.opacity * +(/opacity\(([\d.]+)\)/.exec(s.filter)?.[1] ?? 1);
        if (opaco < 0.1 || /inset\((50|100)%|circle\(0|polygon\(0(px|%)? 0(px|%)?, 0(px|%)? 0/.test(s.clipPath))
          return false;
        if (s.position === 'absolute' && /^rect\((0|1)px,? (0|1)px,? (0|1)px,? (0|1)px\)$/.test(s.clip)) return false;
        if (
          e === i ||
          e === document.body ||
          e === document.documentElement ||
          s.display === 'contents' ||
          s.overflow === 'visible'
        )
          continue;
        // Metido en una caja que lo recorta entero. Si se puede llegar a él moviéndola, se ve.
        const cabe = r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom;
        if (c.width < 12 || c.height < 8 || (!cabe && /hidden|clip/.test(s.overflow))) return false;
      }
      return true;
    };
    const claveDe = f => [...(f || document).querySelectorAll('input[type=password]')].filter(visible);
    const usuarioDe = c => {
      const l = [...(c?.form || document).querySelectorAll('input')].filter(
        i => visible(i) && /^(text|email|tel|)$/.test(i.getAttribute('type') || ''),
      );
      return (
        (c ? l.filter(i => i.compareDocumentPosition(c) & 4).pop() : null) ||
        l.find(i => /user|usuario|email|correo|login|dni|nif/i.test(i.name + i.id + i.autocomplete)) ||
        null
      );
    };
    let usuario = '',
      enviado = '';
    const guarda = () => {
      const l = claveDe().filter(i => i.value);
      if (!l.length) return;
      const c = l.at(-1),
        u = usuarioDe(l[0])?.value || usuario,
        k = u + '\0' + c.value;
      if (k === enviado) return;
      enviado = k;
      ipcRenderer.send('clave-usada', { u, p: c.value });
    };
    addEventListener('submit', guarda, true);
    addEventListener(
      'keydown',
      e => {
        if (e.isTrusted && e.key === 'Enter' && e.target.type === 'password') guarda();
      },
      true,
    );
    addEventListener(
      'click',
      e => {
        if (e.isTrusted && e.composedPath().some(n => n.matches?.('button,input[type=submit],[role=button]'))) guarda();
      },
      true,
    );
    addEventListener(
      'change',
      e => {
        if (e.target.matches?.('input') && usuarioDe(null) === e.target) usuario = e.target.value;
      },
      true,
    );
    const pon = (i, v) => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), 'value').set.call(i, v);
      for (const n of ['input', 'change']) i.dispatchEvent(new Event(n, { bubbles: true }));
    };
    /// Dónde está el campo en la pantalla, para poner la lista a su lado.
    const ancla = i => {
      const r = i.getBoundingClientRect(),
        v = visualViewport,
        k = v?.scale || 1;
      return { x: (r.left - (v?.offsetLeft || 0)) * k, y: (r.top - (v?.offsetTop || 0)) * k, al: r.height * k };
    };
    /// Lo que se ha pedido a Ruster y qué hacer cuando conteste: puede tardar, porque a veces lo elige el usuario.
    const espera = {
      l: new Map(),
      en: null, // El campo que tiene la lista al lado, si ha salido.
      nueva(i, f) {
        const vez = crypto.getRandomValues(new Uint32Array(4)).join('-');
        this.l.set(vez, f);
        this.en = i;
        return vez;
      },
    };
    let pulsado = null;
    ipcRenderer.on('rellena', (_, x) => {
      if (x.pide === 'nueva') return pulsado && propone(pulsado, true);
      if (x.pide === 'direccion') return pulsado && direcciones(pulsado, true);
      espera.l.get(x.vez)?.(x);
    });
    __DIRECCIONES__;
    /// Los campos de una contraseña nueva, con el de repetirla. Si no está claro que lo sea, ninguno.
    const REPITE = /confirm|repe|repit|again|retype|verif|(pass(word)?|clave|contrase[nñ]a)[-_ ]?2/i;
    const nuevasDe = i => {
      const l = claveDe(i.form),
        repite = x =>
          REPITE.test(`${x.name} ${x.id} ${x.placeholder} ${x.ariaLabel || ''} ${x.labels?.[0]?.innerText || ''}`),
        dice = l.filter(x => /new-password/.test(x.autocomplete));
      if (dice.length) return dice.includes(i) || repite(i) ? l.filter(x => dice.includes(x) || repite(x)) : [];
      const n = l.findIndex(repite);
      return n > 0 && !/current-password/.test(l[n - 1].autocomplete) && [n, n - 1].includes(l.indexOf(i))
        ? [l[n - 1], l[n]]
        : [];
    };
    let generada = false;
    const propone = (i, pedida) => {
      let l = nuevasDe(i);
      if (!l.length && pedida && i.type === 'password') l = [i];
      if (!l.length || (!pedida && l.some(x => x.value))) return;
      const topes = l.map(x => x.maxLength).filter(n => n > 0),
        vez = espera.nueva(i, x => {
          generada = true;
          for (const y of l) if (y.isConnected) pon(y, x.p);
        });
      ipcRenderer.send('clave-nueva', ancla(i), vez, topes.length ? Math.min(...topes) : 0);
    };
    // Algunas webs registran sin enviar un formulario: que no se pierda la que nadie ha visto.
    addEventListener('pagehide', () => generada && guarda());
    const hechos = new WeakSet();
    let ultimo = null,
      pulsada = null, // El campo en el que se acaba de pulsar.
      tab = null;
    /// ¿Ha llegado aquí el usuario, y no un guion de la página que mueve el foco? Con el tabulador, el foco cambia cuando la tecla ya ha pasado
    /// por toda la página; si aún la está mirando, es la página quien lo mueve.
    const directo = i => {
      const si = pulsada === i || (!!tab && !tab.defaultPrevented && tab.eventPhase === 0);
      tab = null;
      return si;
    };
    const suelta = f => setTimeout(f, 0);
    addEventListener(
      'keydown',
      e => {
        if (!e.isTrusted || e.key !== 'Tab') return;
        tab = e;
        suelta(() => tab === e && (tab = null));
      },
      true,
    );
    const rellena = async e => {
      const i = e.target,
        suyo = directo(i);
      if (!e.isTrusted || !i.matches?.('input,textarea') || hechos.has(i)) return;
      // Al volver a la ventana el foco vuelve solo: la lista que ya ha salido no sale otra vez.
      if (e.type === 'focusin' && ultimo === i) return;
      ultimo = i;
      if (i.value) return;
      if (!i.matches('input')) return direcciones(i);
      if (nuevasDe(i).length) return propone(i);
      const c = i.type === 'password' ? i : claveDe(i.form)[0],
        u = i.type === 'password' ? usuarioDe(i) : i;
      if (
        (i.type !== 'password' && !(c && usuarioDe(c) === i) && !/username|email/.test(i.autocomplete)) ||
        (c && nuevasDe(c).length)
      )
        return direcciones(i);
      if (!seVe(i)) return;
      const pone = k => {
        hechos.add(i);
        if (u && !u.value && seVe(u)) pon(u, k.u);
        if (c && !c.value && seVe(c)) pon(c, k.p);
      };
      const k = await ipcRenderer.invoke('clave-pide', u?.value || '', ancla(i), espera.nueva(i, pone), suyo);
      if (k?.p) pone(k);
      else if (!k && i.type !== 'password') direcciones(i);
    };
    // Una web puede poner el foco ella sola: solo cuenta si se acaba de pulsar o de teclear.
    addEventListener('focusin', e => navigator.userActivation?.isActive !== false && rellena(e), true);
    // En un campo que ya tiene el foco, pulsar vuelve a sacarla. En otro, lo hace el foco, que llega después.
    addEventListener(
      'mousedown',
      e => {
        if (e.button) return;
        ultimo = null;
        if (e.isTrusted) pulsada = e.target;
        suelta(() => (pulsada = null));
        if (e.target === document.activeElement) rellena(e);
      },
      true,
    );
    addEventListener('contextmenu', e => (pulsado = e.composedPath()[0]), true);
    // La lista se va al escribir o al pasar a otro campo. No al pulsar en ella, que deja a la página sin foco. Si la página se mueve, va detrás.
    const fuera = () => {
      if (espera.en) ipcRenderer.send('rellenar-fuera');
      espera.en = null;
    };
    addEventListener('input', e => e.isTrusted && fuera(), true);
    addEventListener('focusout', e => e.isTrusted && document.hasFocus() && fuera(), true);
    let cuadro = 0;
    addEventListener(
      'scroll',
      () => {
        if (!espera.en || cuadro) return;
        cuadro = requestAnimationFrame(() => {
          cuadro = 0;
          if (!espera.en) return;
          const r = espera.en.getBoundingClientRect();
          if (r.bottom < 0 || r.top > innerHeight || !r.width) fuera();
          else ipcRenderer.send('rellenar-mueve', ancla(espera.en));
        });
      },
      { capture: true, passive: true },
    );
  }
}
if (location.protocol !== 'ruster:') {
  __ESCRITO__;
}
// Dónde se ha pulsado de verdad: con dos webs a la vez, esa pasa a ser la activa (app/windows/split-view.js).
addEventListener('pointerdown', v => v.isTrusted && ipcRenderer.send('toca'), true);
