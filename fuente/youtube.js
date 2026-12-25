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
