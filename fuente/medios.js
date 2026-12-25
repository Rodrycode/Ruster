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
