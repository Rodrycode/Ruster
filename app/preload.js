// Lo que Ruster añade a cada página, en un mundo aparte que la página no puede tocar. Lo monta `montar.py`.
const { ipcRenderer, contextBridge, webFrame } = require('electron');
const mundo = (func, args = []) => {
  try {
    contextBridge.executeInMainWorld({ func, args });
  } catch (e) {
    console.warn(e);
  }
};
if (location.protocol === 'ruster:') {
  contextBridge.exposeInMainWorld('ruster', {
    di: (o, x) => ipcRenderer.invoke('pagina', o, x),
    oye: f => {
      ipcRenderer.on('pagina', (_, d) => f(d));
    },
  });
} else if (/^https?:$/.test(location.protocol)) {
  const huesped = location.hostname;
  // Los retoques de las listas, antes que el código de la página. Así no los frena la política de seguridad de la web.
  {
    const g = ipcRenderer.sendSync('con-escudo', 'guion');
    if (g && typeof g === 'string') webFrame.executeJavaScript(g).catch(() => {});
  }
  mundo(() => {
    Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', {
      get: () => true,
      configurable: true,
      enumerable: true,
    });
  });
  if (huesped === 'challenges.cloudflare.com')
    mundo(
      v => {
        const u = navigator.userAgent.replace(/ Safari\//, ` Electron/${v} Safari/`);
        Object.defineProperty(Navigator.prototype, 'userAgent', { get: () => u, configurable: true, enumerable: true });
      },
      [process.versions.electron],
    );
  // window.close() no llega a la ventana en Electron cuando la vista es nuestra.
  if (window === top)
    mundo(
      c => {
        const o = window.close;
        window.close = () => {
          c();
          try {
            o.call(window);
          } catch {}
        };
      },
      [() => ipcRenderer.send('cierrate')],
    );
  // Chromium sin Chrome no trae prompt(): se pone aquí, y espera la respuesta como el de siempre.
  mundo(
    p => {
      window.prompt = (t = '', v = '') => p(String(t), String(v));
    },
    [(t, v) => ipcRenderer.sendSync('prompt', t, v)],
  );
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(huesped) && ipcRenderer.sendSync('con-escudo'))
    mundo(() => {
      // Quita los anuncios de los datos del reproductor de YouTube antes de que los lea.
(() => {
  const CLAVES = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'];
  const limpiar = o => {
    if (o && typeof o === 'object') {
      for (const x of [
        o,
        o.playerResponse,
        ...(Array.isArray(o) ? o.slice(0, 20).map(e => e && e.playerResponse) : []),
      ])
        if (x && typeof x === 'object') for (const c of CLAVES) if (c in x) delete x[c];
    }
    return o;
  };
  const parse = JSON.parse;
  JSON.parse = function (...a) {
    return limpiar(parse.apply(this, a));
  };
  const json = Response.prototype.json;
  Response.prototype.json = function () {
    return json.apply(this).then(limpiar);
  };
  let inicial;
  Object.defineProperty(window, 'ytInitialPlayerResponse', {
    configurable: true,
    get: () => inicial,
    set: v => {
      inicial = limpiar(v);
    },
  });
  // Los huecos de anuncio de la portada, los resultados y la columna de la derecha.
  const estilo = document.createElement('style');
  estilo.textContent = `ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-promoted-sparkles-web-renderer,
    ytd-promoted-video-renderer, ytd-display-ad-renderer, ytd-companion-slot-renderer, ytd-action-companion-ad-renderer,
    ytd-player-legacy-desktop-watch-ads-renderer, ytd-banner-promo-renderer, ytd-statement-banner-renderer,
    ytd-rich-item-renderer:has(ytd-ad-slot-renderer), ytm-promoted-sparkles-web-renderer, ad-slot-renderer,
    #masthead-ad, #player-ads, ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-ads"]
    { display: none !important }`;
  const poner = () => (document.head || document.documentElement)?.append(estilo);
  if (document.documentElement) poner();
  else
    new MutationObserver((_, m) => {
      if (document.documentElement) {
        m.disconnect();
        poner();
      }
    }).observe(document, { childList: true });
  // Por si alguno se cuela: pulsa «Saltar» en cuanto aparece.
  setInterval(() => {
    if (document.querySelector('.html5-video-player.ad-showing'))
      document.querySelector('.ytp-skip-ad-button, .ytp-ad-skip-button-modern, .ytp-ad-skip-button')?.click();
  }, 400);
})();
;
    });
  if (/^(open\.spotify|(www\.)?netflix)\.com$/.test(huesped) && ipcRenderer.sendSync('con-escudo', 'medios'))
    mundo(() => {
      // Spotify y Netflix: el escudo entero los rompería, así que aquí solo se quitan sus anuncios, los que se ven y los que se oyen.
// Lo que la plataforma cuenta de sí misma, como la promoción de otra serie, no se toca.
(() => {
  const h = location.hostname,
    spotify = h === 'open.spotify.com',
    netflix = /(^|\.)netflix\.com$/.test(h);
  if (!spotify && !netflix) return;
  const pon = css => {
    const e = document.createElement('style');
    e.textContent = css;
    const va = () => (document.head || document.documentElement)?.append(e);
    if (document.documentElement) va();
    else
      new MutationObserver((_, m) => {
        if (document.documentElement) {
          m.disconnect();
          va();
        }
      }).observe(document, { childList: true });
  };
  const parse = JSON.parse,
    sonando = new Set(),
    play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...a) {
    sonando.add(this);
    if (sonando.size > 12) sonando.delete(sonando.values().next().value);
    return play.apply(this, a);
  };
  /// Por si alguno se cuela: callado y al final. Al terminar, todo vuelve a como estaba.
  const antes = new Map();
  let toca = false;
  const salta = (hay, salto) => {
    for (const m of new Set([...sonando, ...document.querySelectorAll('video,audio')])) {
      if (hay) {
        if (!antes.has(m)) antes.set(m, [m.muted, m.playbackRate]);
        m.muted = true;
        salto(m);
      } else if (antes.has(m)) {
        const [c, r] = antes.get(m);
        antes.delete(m);
        m.muted = c;
        m.playbackRate = r;
      }
    }
    toca = hay;
  };

  if (spotify) {
    pon(
      '.ads-container,#leaderboard-ad-element,[data-testid="ad-companion-card"],[data-testid="embedded-ad"],[data-testid="hpto-container"],[href^="https://adclick.g.doubleclick.net/"]{display:none!important}',
    );
    const esAnuncio = t => !!t && (t.content_type === 'AD' || /^spotify:ad:/.test(t.metadata?.uri || ''));
    /// Spotify manda un mapa de lo que sonará: cada parada dice cuál es la siguiente. Donde la siguiente es un anuncio, se pone la de después.
    const limpia = (m, i) => {
      const { states: s, tracks: t } = m || {};
      if (!Array.isArray(s) || !Array.isArray(t) || !s.some(x => esAnuncio(t[x?.track]))) return;
      const malo = n => esAnuncio(t[s[n]?.track]);
      const sigue = n => {
        const v = new Set();
        while (s[n] && malo(n) && !v.has(n)) {
          v.add(n);
          n = s[n].transitions?.advance?.state_index;
        }
        return s[n] && !malo(n) ? n : null;
      };
      for (const x of s)
        for (const k of ['advance', 'skip_next', 'skip_prev']) {
          const y = x?.transitions?.[k];
          if (y && !malo(s.indexOf(x)) && malo(y.state_index)) {
            const n = sigue(y.state_index);
            if (n !== null) y.state_index = n;
          }
        }
      // Si es lo que toca ya, o detrás no hay nada todavía, empieza por su final.
      for (let n = 0; n < s.length; n++)
        if (malo(n)) {
          const d = t[s[n].track].metadata?.duration || 0;
          s[n].disallow_seeking = false;
          s[n].restrictions = {};
          s[n].initial_playback_position = d;
          s[n].position_offset = d;
        }
    };
    const mira = o => {
      try {
        if (o.state_machine) limpia(o.state_machine);
        for (const p of [...(Array.isArray(o.payloads) ? o.payloads : []), ...Object.values(o.commands || {})])
          if (p?.state_machine) limpia(p.state_machine);
      } catch {}
      return o;
    };
    JSON.parse = function (...a) {
      const o = parse.apply(this, a);
      return o && typeof o === 'object' && (o.state_machine || o.payloads || o.commands) ? mira(o) : o;
    };
    const json = Response.prototype.json;
    Response.prototype.json = function () {
      return json.apply(this).then(o => (o && typeof o === 'object' ? mira(o) : o));
    };
    setInterval(() => {
      const hay =
        !!document.querySelector(
          '[data-testid="context-item-info-ad-subtitle"],[data-testid="now-playing-widget"] [href*="adclick"],[data-testid="track-info-advertiser"]',
        ) ||
        /^(Advertisement|Anuncio|Publicidad)\b/i.test(document.title) ||
        navigator.mediaSession?.metadata?.title === 'Advertisement';
      if (hay || toca)
        salta(hay, m => {
          if (Number.isFinite(m.duration) && m.duration < 180 && m.currentTime < m.duration - 0.3)
            m.currentTime = m.duration - 0.2;
        });
    }, 250);
  }

  if (netflix) {
    // Los cortes vienen en una lista aparte de la película: sin ella, la película sigue de un tirón.
    JSON.parse = function (...a) {
      const o = parse.apply(this, a);
      try {
        if (o && typeof o === 'object') {
          if (o.result?.adverts) delete o.result.adverts;
          if (o.data?.pinotPausedPlaybackPage) delete o.data.pinotPausedPlaybackPage;
        }
      } catch {}
      return o;
    };
    setInterval(() => {
      const hay = [
        ...document.querySelectorAll(
          '[data-uia="ads-info-container"],[data-uia="ads-info-time"],[data-uia="ads-info-count"]',
        ),
      ].some(e => e.getClientRects().length);
      if (hay || toca)
        salta(hay, m => {
          m.playbackRate = 16;
        });
    }, 250);
  }
})();
;
    });
  // Qué huecos se esconden, con el criterio de Brave: nunca algo que lleve contenido de la propia web.
{
  const M = { postMessage: x => ipcRenderer.invoke('visual', x) },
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
          for (const x of e.querySelectorAll('a[href] img, article, h2 a[href], h3 a[href]'))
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
  // Un aviso que se quita puede dejar la página sin poder bajar. Si está bloqueada, hay más abajo y nada encima que lo explique, se suelta.
  const suelta = () => {
    const h = document.documentElement,
      b = document.body;
    if (window !== top || !b || document.readyState !== 'complete') return;
    const fija = e => /hidden|clip/.test(getComputedStyle(e).overflowY);
    if (!fija(h) && !fija(b)) return;
    if (Math.max(h.scrollHeight, b.scrollHeight) < innerHeight + 400) return;
    if (document.querySelector('dialog[open]')) return;
    for (const x of [0.2, 0.5, 0.8])
      for (const y of [0.25, 0.5, 0.75])
        for (
          let e = document.elementFromPoint(innerWidth * x, innerHeight * y);
          e && e !== b && e !== h;
          e = e.parentElement
        )
          if (getComputedStyle(e).position === 'fixed') return;
    for (const e of [h, b]) if (fija(e)) e.style.setProperty('overflow-y', 'auto', 'important');
  };
  let hoja = null;
  try {
    hoja = new CSSStyleSheet();
    if (!document.adoptedStyleSheets) hoja = null;
  } catch {}
  const estilo = hoja ? null : document.createElement('style'); // Safari anterior a 16.4
  const fijos = [],
    activos = new Set(),
    vistos = new Set();
  let puesta = false;
  const pinta = () => {
    const css = [...new Set([...fijos, ...activos])]
      .filter(s => !perdonados.has(s))
      .map(s => s + '{display:none!important}')
      .join('\n');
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
  if (M)
    pide({ t: 'web' })
      .then(r => {
        entera = !!r.entera;
        fijos.push(...r.fijos);
        if (fijos.length) pinta();
        // En un marco de otra web no hay nada propio que mirar.
        if (window !== top && !(document.referrer && deQuien(document.referrer))) return;
        pon(r.criba);
        let reloj = 0,
          repaso = 0;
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
        }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
        todo();
        addEventListener('DOMContentLoaded', luego);
        addEventListener('load', () => {
          luego();
          setTimeout(luego, 1200);
          if (!entera) for (const t of [2500, 5000]) setTimeout(suelta, t);
        });
      })
      .catch(() => {});
}
;
  // Al pulsar un enlace a otra web: se salta el intermediario que rastrea y se quitan los parámetros que identifican a la persona.
// Reglas de Brave (github.com/brave/adblock-lists, MPL 2.0).
{
  const PAR = [
    {
        "include": [
            "*://*/*"
        ],
        "exclude": [],
        "params": [
            "__hsfp",
            "__hssc",
            "__hstc",
            "__s",
            "_bhlid",
            "_branch_match_id",
            "_branch_referrer",
            "_gl",
            "_hsenc",
            "_openstat",
            "at_recipient_id",
            "at_recipient_list",
            "bbeml",
            "bsft_clkid",
            "bsft_uid",
            "dclid",
            "et_rid",
            "fb_action_ids",
            "fb_comment_id",
            "fbclid",
            "gclid",
            "guce_referrer",
            "guce_referrer_sig",
            "hsCtaTracking",
            "irclickid",
            "mc_eid",
            "ml_subscriber",
            "ml_subscriber_hash",
            "msclkid",
            "mtm_cid",
            "oft_c",
            "oft_ck",
            "oft_d",
            "oft_id",
            "oft_ids",
            "oft_k",
            "oft_lk",
            "oft_sk",
            "oly_anon_id",
            "oly_enc_id",
            "pk_cid",
            "rb_clickid",
            "s_cid",
            "sc_customer",
            "sc_eh",
            "sc_uid",
            "sfmc_activityid",
            "sfmc_id",
            "sms_click",
            "sms_source",
            "sms_uph",
            "srsltid",
            "ss_email_id",
            "syclid",
            "ttclid",
            "twclid",
            "unicorn_click_id",
            "vero_conv",
            "vero_id",
            "vgo_ee",
            "wbraid",
            "wickedid",
            "yclid",
            "ymclid",
            "ysclid"
        ]
    },
    {
        "include": [
            "*://*.instagram.com/*",
            "*://instagram.com/*"
        ],
        "exclude": [],
        "params": [
            "igsh",
            "igshid",
            "stkn"
        ]
    },
    {
        "include": [
            "*://*.twitter.com/*",
            "*://twitter.com/*",
            "*://*.x.com/*",
            "*://x.com/*"
        ],
        "exclude": [],
        "params": [
            "a",
            "ref_src",
            "ref_url",
            "s",
            "t"
        ]
    },
    {
        "include": [
            "*://*.youtube.com/*",
            "*://youtube.com/*",
            "*://youtu.be/*"
        ],
        "exclude": [],
        "params": [
            "si"
        ]
    }
]
,
    REB = [
  {
    "include": [
      "*://*.prsm1.com/r?*",
      "*://lcmspubcontact.lc.ca.gov/PublicLCMS/LinkTracking.php?*",
      "*://cc.zdnet.com/v1/otc/*",
      "*://cc.cnet.com/v1/otc/*",
      "*://cc.mashable.com/v1/*",
      "*://howl.me/link/?*",
      "*://www.pntrac.com/t/*",
      "*://track.flexlinks.com/a.ashx?*",
      "*://www.wordseed.com/go/*",
      "*://visit.ws/visit/*",
      "*://laylo.co/e/*",
      "*://llo.to/e/*",
      "*://g-o-media.digidip.net/visit?*",
      "*://www.dpbolvw.net/click-*",
      "*://www.tkqlhce.com/click-",
      "*://backerkit.com/ahoy/messages/*/click?*",
      "*://www.sopasti.com/anime.php?*",
      "*://flake.creditcable.info/*",
      "*://www.forocoches.com/link.php?*",
      "*://mcpedl.com/leaving/?*",
      "*://track.effiliation.com/servlet/effi.redir*",
      "*://go.skimresources.com/*",
      "*://shop-links.co/link*",
      "*://www.jdoqocy.com/click-*",
      "*://www.kqzyfj.com/click-*",
      "*://www.pjtra.com/t/*",
      "*://*.narrativ.com/api/v0/client_redirect/*",
      "*://c.pepperjamnetwork.com/click*",
      "*://*.avantlink.com/click.php?*",
      "*://*.pjatr.com/t/*",
      "*://www.pntrs.com/t/*",
      "*://*.nordstrom.com/Linkshare?*",
      "*://pj.nutribullet.com/t/*",
      "*://www.gopjn.com/t/*",
      "*://pvn.mediamarkt.de/trck/eclick/*",
      "*://pvn.saturn.de/trck/eclick/*",
      "*://api.bam-x.com/api/v1/clickmate/*",
      "*://go.redirectingat.com/*",
      "*://x.chip.de/linktrack/button/*",
      "*://*.mailchimp.com/mctx/clicks?*",
      "*://*.tradedoubler.com/click?*",
      "*://cc.techbargains.com/v1/otc/*",
      "*://www.anrdoezrs.net/click-*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "url"
  },
  {
    "include": [
      "*://t.cfjump.com/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "Url"
  },
  {
    "include": [
      "*://r.bttn.io/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "btn_url"
  },
  {
    "include": [
      "*://trk.pmsrv.co/v2/trk?*",
      "*://trk.pm-srv.co/v2/trk?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "rurl"
  },
  {
    "include": [
      "*://app.hive.co/email/elt/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "next"
  },
  {
    "include": [
      "*://redir.tradedoubler.com/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "_td_deeplink"
  },
  {
    "include": [
      "*://clicks.trx-hub.com/xid/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "q"
  },
  {
    "include": [
      "*://www.zenaps.com/rclick.php*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "pr"
  },
  {
    "include": [
      "*://www.clixgalore.com/Lead.aspx*"
    ],
    "exclude": [
    ],
    "prepend_scheme": "http",
    "action": "redirect",
    "param": "AffDirectURL"
  },
  {
    "include": [
      "*://www.clixgalore.com/Lead.aspx*"
    ],
    "exclude": [
    ],
    "prepend_scheme": "http",
    "action": "redirect",
    "param": "LP"
  },
  {
    "include": [
      "*://rd.bizrate.com/rd2?*",
      "*://rd.connexity.net/rd?*",
      "*://rd.bizrate.com/rd?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "t"
  },
  {
    "include": [
      "*://ad.atdmt.com/s/go;*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "h"
  },
  {
    "include": [
      "*://*.demdex.net/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "d_rd"
  },
  {
    "include": [
      "*://www.awin1.com/cread.php?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "ued"
  },
  {
    "include": [
      "*://www.awin1.com/cread.php?*",
      "*://www.awin1.com/awclick.php?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "p"
  },
  {
    "include": [
      "*://search.app/?*",
      "*://*.getprice.com.au/prodhits.aspx?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "link"
  },
  {
    "include": [
      "*://www.shareasale.com/r.cfm?*",
      "*://shareasale.com/r.cfm?*",
      "*://www.shareasale-analytics.com/r.cfm?*",
      "*://shareasale-analytics.com/r.cfm?*"
   ],
   "exclude": [
   ],
   "prepend_scheme": "https",
   "action": "redirect",
   "param": "urllink"
  },
  {
    "include": [
      "*://click.icptrack.com/icp/relay.php*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "destination"
  },
  {
    "include": [
      "*://t.lever-analytics.com/email-link?",
      "*://cat.criteo.com/beacon?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "dest"
  },
  {
    "include": [
      "*://*.dttq.net/c/*",
      "*://c212.net/c/link/?*",
      "*://*.c9ftyd.net/c/*",
      "*://*.iyhh.net/c/*",
      "*://*.glg9ob.net/c/*",
      "*://*.evyy.net/c/*",
      "*://*.uikc.net/c/*",
      "*://*.ztk5.net/*",
      "*://*.rg35.net/*",
      "*://sherlock.scribblelive.com/r?*",
      "*://*.engage.squarespace-mail.com/r?*",
      "*://engage.squarespace-mail.com/r?*",
      "*://goto.target.com/c/*",
      "*://goto.walmart.com/c/*",
      "*://*.sjv.io/c/*",
      "*://*.8ocm68.net/c/*",
      "*://*.xovt.net/c/*",
      "*://*.i114863.net/c/*",
      "*://*.58dp.net/c/*",
      "*://*.pxf.io/c/*",
      "*://*.7tiv.net/c/*",
      "*://*.5ad6.net/c/*",
      "*://*.q77h.net/c/*",
      "*://*.3uu8.net/c/*",
      "*://*.uxsi.net/c/*",
      "*://*.njih.net/c/*",
      "*://*.pdy5.net/c/*",
      "*://*.igs4ds.net/c/*",
      "*://*.mvvx.net/c/*",
      "*://*.xwrk.net/c/*",
      "*://*.fziv.net/c/*",
      "*://*.lvuv.net/c/*",
      "*://*.xibx.net/c/*",
      "*://*.attfm2.net/c/*",
      "*://*.tkjf.net/c/*",
      "*://deeplink-bh.datafeedfile.com/sl/*",
      "*://deeplink-bh.datafeedfile.com/sl?*",
      "*://*.a9yw.net/c/*",
      "*://*.pfm4.net/c/*",
      "*://*.i254217.net/c/*",
      "*://*.i182465.net/c/*",
      "*://*.vthnbx.net/c/*",
      "*://*.ryvx.net/c/*",
      "*://*.7eer.net/c/*",
      "*://microsoft.msafflnk.net/c/*",
      "*://*.i312864.net/c/*",
      "*://*.tmfhgn.net/c/*",
      "*://*.obak77.net/c/*",
      "*://*.yvzx.net/c/*",
      "*://goto.carters.com/c/*",
      "*://*.ioym.net/c/*",
      "*://*.ntaf.net/c/*",
      "*://*.zlwlj8.net/c/*",
      "*://*.uvwgb9.net/c/*",
      "*://*.3anx.net/c/*",
      "*://*.rrmo.net/c/*",
      "*://*.i308314.net/c/*",
      "*://*.uqhv.net/c/*",
      "*://*.vzew.net/c/*",
      "*://*.qflm.net/c/*",
      "*://*.rfvk.net/c/*",
      "*://redirect.viglink.com/*",
      "*://*.am3t9s.net/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "u"
  },
  {
    "include": [
      "*://ck.jp.ap.valuecommerce.com/servlet/referral?*",
      "*://atrrd.valuecommerce.com/resolve/*",
      "*://*.valuecommerce.ne.jp/cgi-bin/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "vc_url"
  },
  {
    "include": [
      "*://target.georiot.com/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "GR_URL"
  },
  {
    "include": [
      "*://click.linksynergy.com/deeplink*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "murl"
  },
  {
    "include": [
      "*://*.ouo.today/*"
    ],
    "exclude": [
    ],
    "action": "base64,redirect",
    "param": "cr"
  },
  {
    "include": [
      "*://www.ojrq.net/p/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "return"
  },
  {
    "include": [
      "*://d.agkn.com/pixel/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "l1"
  },
  {
    "include": [
      "*://t.mailpgn.com/l/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "fl"
  },
  {
    "include": [
      "*://jsv3.recruitics.com/redirect?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "rx_url"
  },
  {
    "include": [
      "*://app.adjust.com/*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "redirect"
  },
  {
    "include": [
      "*://pvn.mediamarkt.de/trck/eclick/*"
    ],
    "exclude": [
    ],
    "action": "base64,redirect",
    "param": "url64fb"
  },
  {
    "include": [
      "*://www.googleadservices.com/pagead/aclk?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "adurl"
  },
  {
    "include": [
      "*://*.lt.acemlna.com/Prod/link-tracker?*",
      "*://*.lt.acemlnb.com/Prod/link-tracker?*",
      "*://*.lt.acemlnc.com/Prod/link-tracker?*",
      "*://*.lt.acemlnd.com/Prod/link-tracker?*",
      "*://*.lt.emlnk.com/Prod/link-tracker?*",
      "*://*.lt.emlnk1.com/Prod/link-tracker?*",
      "*://*.lt.emlnk2.com/Prod/link-tracker?*",
      "*://*.lt.emlnk3.com/Prod/link-tracker?*",
      "*://*.lt.emlnk4.com/Prod/link-tracker?*",
      "*://*.lt.emlnk5.com/Prod/link-tracker?*",
      "*://*.lt.emlnk6.com/Prod/link-tracker?*",
      "*://*.lt.emlnk7.com/Prod/link-tracker?*",
      "*://*.lt.emlnk8.com/Prod/link-tracker?*",
      "*://*.lt.emlnk9.com/Prod/link-tracker?*",
      "*://*.bluelena.io/Prod/link-tracker?*",
      "*://*.golfbacksolutions.com/Prod/link-tracker?*",
      "*://*.prospect2.com/Prod/link-tracker?*"
    ],
    "exclude": [
    ],
    "action": "base64,redirect",
    "param": "redirectUrl"
  },
  {
    "include": [
      "*://*.page.link/?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "ofl"
  },
  {
    "include": [
      "*://*.cdn.ampproject.org/c/s/*"
    ],
    "pref": "brave.de_amp.enabled",
    "exclude": [
    ],
    "prepend_scheme": "https",
    "action": "regex-path",
    "param": "^/c/s/(.*)$"
  },
  {
    "include": [
      "*://click.redditmail.com/*"
    ],
    "exclude": [
    ],
    "action": "regex-path",
    "param": "^/CL0/([^/]+)/.*$"
  },
  {
    "include": [
      "*://*.streak-link.com/*",
      "*://streaklinks.com/*"
    ],
    "exclude": [
    ],
    "action": "regex-path",
    "param": "^/[^/]+/(.*)$"
  },
  {
    "include": [
      "*://*.turbopages.org/*/s/*"
    ],
    "pref": "brave.de_amp.enabled",
    "exclude": [
    ],
    "prepend_scheme": "https",
    "action": "regex-path",
    "param": "^/([^/]+)/s(/.*)$"
  },
  {
    "include": [
      "*://click.pstmrk.it/2s/*",
      "*://click.pstmrk.it/2sm/*",
      "*://click.pstmrk.it/2ts/*",
      "*://click.pstmrk.it/3s/*",
      "*://click.pstmrk.it/3ts/*"
    ],
    "exclude": [
    ],
    "prepend_scheme": "https",
    "action": "regex-path",
    "param": "^/[23]t?sm?/([^/]+)/.*$"
  },
  {
    "include": [
      "*://click.pstmrk.it/2/*",
      "*://click.pstmrk.it/2m/*",
      "*://click.pstmrk.it/3/*"
    ],
    "exclude": [
    ],
    "prepend_scheme": "http",
    "action": "regex-path",
    "param": "^/[23]m?/([^/]+)/.*$"
  },
  {
    "include": [
      "*://*.awstrack.me/L0/*"
    ],
    "exclude": [
    ],
    "action": "regex-path",
    "param": "^/L0/([^/]+)/.*$"
  },
  {
    "include": [
      "*://shopping.yahoo.com/rdlw?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "gcReferrer"
  },
  {
    "include": [
      "*://www.google.com/amp/s/*"
    ],
    "pref": "brave.de_amp.enabled",
    "exclude": [
    ],
    "prepend_scheme": "https",
    "action": "regex-path",
    "param": "^/amp/s/(.*)$"
  },
  {
     "include": [
       "https://buy.geni.us/Proxy.ashx?*"
     ],
     "exclude": [
     ],
     "action": "redirect",
     "param": "GR_URL"
  },
  {
    "include": [
      "https://dev-pages.brave.software/navigation-tracking/error.html?*",
      "https://dev-pages.bravesoftware.com/navigation-tracking/error.html?*"
    ],
    "exclude": [
    ],
    "action": "redirect",
    "param": "brave_testing"
  },
  {
    "include": [
      "https://dev-pages.brave.software/navigation-tracking/error.html?*",
      "https://dev-pages.bravesoftware.com/navigation-tracking/error.html?*"
    ],
    "exclude": [
    ],
    "action": "base64,redirect",
    "param": "brave_testing_base64"
  },
  {
    "include": [
      "https://dev-pages.brave.software/navigation-tracking/regex-multiple-capture-groups/*",
      "https://dev-pages.bravesoftware.com/navigation-tracking/regex-multiple-capture-groups/*"
    ],
    "exclude": [
    ],
    "prepend_scheme": "https",
    "action": "regex-path",
    "param": "^/navigation-tracking/regex-multiple-capture-groups/(.*)/test/(.*);.html$"
  },
  {
    "include": [
      "https://dev-pages.brave.software/navigation-tracking/*",
      "https://dev-pages.bravesoftware.com/navigation-tracking/*"
    ],
    "exclude": [
    ],
    "prepend_scheme": "https",
    "action": "regex-path",
    "param": "^/navigation-tracking/(.*);.html$"
  },
  {
    "include": [
      "*://y2u.be/*"
    ],
    "exclude": [
    ],
    "action": "regex-path-template",
    "param": "^/([^/]+)$",
    "redirect_url_template": "https://www.youtube.com/watch?v=$1"
  }
]
;
  const er = p => {
    const m = /^(\*|https?):\/\/([^/]*)(\/.*)$/.exec(p);
    if (!m) return null;
    const e = s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(
      '^' +
        (m[1] === '*' ? 'https?' : m[1]) +
        '://' +
        (m[2].startsWith('*.') ? '([^/]+\\.)?' + e(m[2].slice(2)) : e(m[2]).replace('.*', '[^/]*')) +
        e(m[3]) +
        '$',
    );
  };
  const casa = (l, u) => l.some(p => p === '*://*/*' || (er(p)?.test(u) ?? false));
  const sitio = h => h.split('.').slice(-2).join('.');
  const salta = u => {
    for (const r of REB) {
      if (!casa(r.include, u) || casa(r.exclude || [], u)) continue;
      try {
        const o = new URL(u);
        let d;
        if (r.action.startsWith('regex-path')) {
          const m = new RegExp(r.param).exec(o.pathname);
          if (!m) continue;
          d = r.redirect_url_template
            ? r.redirect_url_template.replace(/\$(\d)/g, (_, n) => m[n] ?? '')
            : decodeURIComponent(m.slice(1).join(''));
        } else {
          d = o.searchParams.get(r.param);
          if (d && r.action.startsWith('base64')) d = atob(d.replace(/-/g, '+').replace(/_/g, '/'));
        }
        if (!d) continue;
        if (r.prepend_scheme && !/^https?:\/\//.test(d)) d = r.prepend_scheme + '://' + d;
        const f = new URL(d);
        // Igual que Brave: solo a otra web de verdad, nunca a otra cosa que no sea http.
        if (/^https?:$/.test(f.protocol) && f.hostname.includes('.') && sitio(f.hostname) !== sitio(o.hostname))
          return f.href;
      } catch {}
    }
    return u;
  };
  const limpia = u => {
    const [b, h] = u.split(/#(.*)/s),
      i = b.indexOf('?');
    if (i < 0) return u;
    const fuera = new Set(PAR.filter(r => casa(r.include, u) && !casa(r.exclude || [], u)).flatMap(r => r.params));
    const q = b.slice(i + 1).split('&'),
      k = q.filter(p => {
        const n = p.split('=')[0];
        return !(fuera.has(n) || (n === 'mkt_tok' && !/unsubscribe|emailWebview/i.test(u)));
      });
    return k.length === q.length
      ? u
      : b.slice(0, i) + (k.length ? '?' + k.join('&') : '') + (h === undefined ? '' : '#' + h);
  };
  const L = e => {
    const a = e.composedPath().find(n => n.tagName === 'A' && n.href);
    if (!a || !/^https?:/.test(a.href)) return;
    try {
      if (sitio(new URL(a.href).hostname) === sitio(location.hostname)) return;
    } catch {
      return;
    }
    const n = limpia(salta(a.href));
    if (n !== a.href) a.href = n;
  };
  addEventListener('click', L, true);
  addEventListener('auxclick', L, true);
}
;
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
  }
  // Contraseñas. Se rellenan al entrar en el campo, no solas: así un guion colado en la página no puede leerlas.
  if (window === top) {
    const visible = i => i && !i.disabled && !i.readOnly && i.getClientRects().length > 0;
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
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v);
      for (const n of ['input', 'change']) i.dispatchEvent(new Event(n, { bubbles: true }));
    };
    const hechos = new WeakSet();
    const rellena = async e => {
      const i = e.target;
      if (!e.isTrusted || !i.matches?.('input') || hechos.has(i) || i.value) return;
      const c = i.type === 'password' ? i : claveDe(i.form)[0],
        u = i.type === 'password' ? usuarioDe(i) : i;
      if (i.type !== 'password' && !(c && usuarioDe(c) === i) && !/username|email/.test(i.autocomplete)) return;
      if (c && /new-password/.test(c.autocomplete)) return;
      hechos.add(i);
      const k = await ipcRenderer.invoke('clave-pide', u?.value || '');
      if (!k) return;
      if (u && !u.value) pon(u, k.u);
      if (c && !c.value) pon(c, k.p);
    };
    addEventListener('focusin', rellena, true);
    addEventListener('mousedown', rellena, true);
  }
}
