'use strict';
// Descarga avanzada: todos los vídeos y músicas de la página abierta, para elegir cuáles bajar.
const D = require('../storage/data'),
  B = require('./media-download');
const TOPE = 100,
  web = u => {
    try {
      const x = new URL(u);
      return /^https?:$/.test(x.protocol) ? x : null;
    } catch {
      return null;
    }
  };
/// Reproductores que otras webs incrustan: de la dirección del marco a la del vídeo. Sin segunda parte, vale la suya.
const MARCOS = [
  [
    /^https?:\/\/(?:www\.|m\.)?youtube(?:-nocookie)?\.com\/(?:embed|v|shorts|live)\/(?!videoseries)([\w-]{11})(?![\w-])/,
    m => 'https://www.youtube.com/watch?v=' + m[1],
  ],
  [/^https?:\/\/youtu\.be\/([\w-]{11})(?![\w-])/, m => 'https://www.youtube.com/watch?v=' + m[1]],
  [
    /^https?:\/\/(?:www\.|m\.|music\.)?youtube\.com\/watch\?(?:[^#]*&)?v=([\w-]{11})(?![\w-])/,
    m => 'https://www.youtube.com/watch?v=' + m[1],
  ],
  [
    /^https?:\/\/player\.vimeo\.com\/video\/(\d+)(?:\?(?:[^#]*&)?h=([0-9a-f]+))?/,
    m => `https://vimeo.com/${m[1]}${m[2] ? '/' + m[2] : ''}`,
  ],
  [
    /^https?:\/\/(?:www\.|geo\.)?dailymotion\.com\/(?:embed\/)?(?:video\/|player(?:\/\w+)?\.html\?(?:[^#]*&)?video=)(\w+)/,
    m => 'https://www.dailymotion.com/video/' + m[1],
  ],
  [/^https?:\/\/dai\.ly\/(\w+)/, m => 'https://www.dailymotion.com/video/' + m[1]],
  [
    /^https?:\/\/www\.facebook\.com\/plugins\/(?:video|post)\.php\?(?:[^#]*&)?href=([^&#]+)/,
    m => decodeURIComponent(m[1]),
  ],
  [/^https?:\/\/platform\.twitter\.com\/embed\/[^#]*[?&]id=(\d+)/, m => 'https://x.com/i/status/' + m[1]],
  [
    /^https?:\/\/www\.tiktok\.com\/(?:embed(?:\/v\d)?|player\/v1)\/(\d+)/,
    m => 'https://www.tiktok.com/@_/video/' + m[1],
  ],
  [/^https?:\/\/www\.instagram\.com\/(p|reel|tv)\/([\w-]+)\/embed/, m => `https://www.instagram.com/${m[1]}/${m[2]}/`],
  [/^https?:\/\/player\.twitch\.tv\/\?(?:[^#]*&)?video=v?(\d+)/, m => 'https://www.twitch.tv/videos/' + m[1]],
  [/^https?:\/\/clips\.twitch\.tv\/embed\?(?:[^#]*&)?clip=([\w-]+)/, m => 'https://clips.twitch.tv/' + m[1]],
  [/^https?:\/\/w\.soundcloud\.com\/player\/?\?(?:[^#]*&)?url=([^&#]+)/, m => decodeURIComponent(m[1])],
  [/^https?:\/\/streamable\.com\/(?:[eo]\/)?(\w{3,})\/?(?:[?#]|$)/, m => 'https://streamable.com/' + m[1]],
  [/^https?:\/\/embed\.ted\.com\/(?:talks\/)?([^?#]+)/, m => 'https://www.ted.com/talks/' + m[1].split('/').pop()],
  [/^https?:\/\/archive\.org\/embed\/([^/?#]+)/, m => 'https://archive.org/details/' + m[1]],
  [/^https?:\/\/odysee\.com\/\$\/embed\/([^?#]+)/, m => 'https://odysee.com/' + m[1]],
  [
    /^https?:\/\/player\.bilibili\.com\/player\.html\?(?:[^#]*&)?bvid=(\w+)/,
    m => 'https://www.bilibili.com/video/' + m[1],
  ],
  [/^https?:\/\/(?:www\.)?rumble\.com\/embed\/\w+/],
  [
    /^https?:\/\/fast\.wistia\.(?:net|com)\/embed\/(?:iframe|medias)\/(\w+)/,
    m => 'https://fast.wistia.net/embed/iframe/' + m[1],
  ],
  [/^https?:\/\/players\.brightcove\.net\/\d+\/[^?#]+\?(?:[^#]*&)?video(?:Id|ID)=/],
  [/^https?:\/\/(?:cdn|content)\.jwplatform\.com\/players\/\w+/],
  [/^https?:\/\/[^/]*\.?kaltura\.com\/.*entry_?id/i],
  [/^https?:\/\/(?:www\.)?loom\.com\/(?:embed|share)\/(\w+)/, m => 'https://www.loom.com/share/' + m[1]],
  [/^https?:\/\/(?:iframe|player)\.mediadelivery\.net\/(?:embed|play)\/\d+\/[\w-]+/],
  [/^https?:\/\/(?:www\.)?ok\.ru\/videoembed\/(\d+)/, m => 'https://ok.ru/video/' + m[1]],
  [/^https?:\/\/(?:vk\.com|vkvideo\.ru)\/video_ext\.php\?/],
  [/^https?:\/\/[^/]+\/(?:videos\/embed|embed\/videos)\/[\w-]{20,}/],
  [
    /^https?:\/\/(?:www\.)?rtve\.es\/drmn\/embed\/video\/(\d+)/,
    m => 'https://www.rtve.es/play/videos/v/v/' + m[1] + '/',
  ],
  [/^https?:\/\/bandcamp\.com\/EmbeddedPlayer\//],
];
/// Enlaces que llevan a un vídeo concreto, no a la portada ni a un perfil.
const ENLACES = [
  /^https?:\/\/(?:www\.|m\.)?facebook\.com\/(?:watch\/?\?v=|reel\/\d|[^/]+\/videos\/)/,
  /^https?:\/\/(?:www\.)?instagram\.com\/(?:[^/]+\/)?(?:reel|tv)\/./,
  /^https?:\/\/(?:www\.)?tiktok\.com\/@[^/]+\/video\/\d/,
  /^https?:\/\/(?:x|twitter)\.com\/[^/]+\/status\/\d+\/video\//,
  /^https?:\/\/(?:www\.)?twitch\.tv\/(?:videos\/\d|[^/]+\/clip\/)/,
  /^https?:\/\/(?:www\.)?rtve\.es\/play\/videos\/[^/]+\/[^/]+\/\d+/,
  /^https?:\/\/(?:www\.)?ted\.com\/talks\/[\w]+$/,
  /^https?:\/\/(?:www\.)?vimeo\.com\/(?:[^?#]*\/)?\d{5,}/,
  /^https?:\/\/(?:www\.)?bilibili\.com\/video\/\w/,
  /^https?:\/\/odysee\.com\/@[^/]+\/[^/?]+:\w/,
  /^https?:\/\/[^/]+\.bandcamp\.com\/track\/./,
  /^https?:\/\/[^?#]+\.(?:mp4|m4v|webm|mov|mkv|ogv|mp3|m4a|flac|ogg|opus|wav|m3u8|mpd)(?:[?#]|$)/i,
];
const NOES = /\.(vtt|srt|jpe?g|png|gif|webp|avif|svg|css|js|json|html?)([?#]|$)|\/wiki\/[^/]+:/i,
  BOTON =
    /^(siguiente|anterior|next|previous|play|reproducir|ver|watch)( (video|vídeo|ahora|now|(en|on) \w+))?( ?\(.*\))?$/i;
/// Hay un reproductor en la página, sea de la web que sea.
const lleva = p => !!p && (p.medios || []).some(m => m.de === sin(p.url));
const clave = u => /^https?:\/\/(?:www\.)?vimeo\.com\/(?!ondemand)(?:[^?#]*\/)?(\d{5,})(?:\/|$|\?)/.exec(u)?.[1] || u;
const SONIDO = /\.(mp3|m4a|flac|ogg|opus|wav|aac)([?#]|$)/i,
  FLUJO = /\.(m3u8|mpd)([?#]|$)/i;
const deMarco = u => {
  for (const [r, f] of MARCOS) {
    const m = r.exec(u);
    if (m) {
      try {
        const x = f ? f(m) : u;
        return web(x) ? x : '';
      } catch {
        return '';
      }
    }
  }
  return '';
};
const deEnlace = u =>
  ENLACES.some(r => r.test(u))
    ? deMarco(u) || u
    : /youtu\.?be|dailymotion|dai\.ly|streamable/.test(u)
      ? deMarco(u)
      : '';
/// Lo que la página pide para reproducir, apuntado según pasa: así se ven los reproductores que no enseñan la dirección.
function apunta(p, d, pagina) {
  if (
    !p ||
    !(d.resourceType === 'media' || FLUJO.test(d.url) || (d.resourceType === 'subFrame' && deMarco(d.url))) ||
    !web(d.url) ||
    NOES.test(d.url)
  )
    return false;
  const l = (p.medios ||= []),
    de = sin(pagina),
    nuevo = !l.some(x => x.de === de);
  if (!l.some(x => x.u === d.url)) l.push({ u: d.url, de });
  if (l.length > 60) l.shift();
  return nuevo;
}
const sin = u => String(u).split('#')[0];
// Corre dentro de cada marco de la página. Devuelve solo texto; lo de fuera no se fía y lo vuelve a mirar todo.
const MIRA = `(()=>{const r=[],t=e=>(e||'').replace(/\\s+/g,' ').trim().slice(0,160),abs=u=>{try{return new URL(u,document.baseURI).href}catch{return''}},pon=(k,u,n,s)=>{u=u&&abs(u);if(/^https?:/.test(u)&&u.length<4000&&r.length<600)r.push({k,u,n:t(n),s:Math.round(s)||0})};
const cerca=e=>{for(let p=e,i=0;p&&i<7;p=p.parentElement,i++){const h=p.querySelector('figcaption,h1,h2,h3,h4,[class*=title i]');if(h&&t(h.innerText))return h.innerText}return''};
const raices=[document];for(let i=0;i<raices.length&&i<200;i++)for(const e of raices[i].querySelectorAll('*'))if(e.shadowRoot)raices.push(e.shadowRoot);const q=s=>raices.flatMap(x=>[...x.querySelectorAll(s)]);
for(const v of q('video,audio')){const n=v.title||v.getAttribute('aria-label')||cerca(v),us=[v.currentSrc,v.src,v.dataset.src,...[...v.querySelectorAll('source')].map(s=>s.src||s.dataset.src)].filter(u=>u&&!/^(blob|data):/.test(u));if(us.length)pon(v.tagName==='AUDIO'?'a':'v',us[0],n,v.duration);else{const c=v.closest('article,li,[role=article]');for(const a of c?c.querySelectorAll('a[href*="/status/"],a[href*="/reel/"],a[href*="/video"]'):[])if(/\\/(status\\/\\d+|reel\\/[^/]+|videos?\\/[^/]+)\\/?$/.test(a.pathname)){pon('v',a.href,n||c.innerText);break}}}
for(const f of q('iframe,embed,object,amp-iframe'))for(const u of[f.src,f.data,f.getAttribute('src'),f.dataset.src,f.dataset.lazySrc,f.dataset.srcLazy,f.dataset.litespeedSrc,f.dataset.cookieblockSrc,f.dataset.originalSrc])if(u){pon('m',u,f.title||cerca(f))}
for(const e of q('lite-youtube,youtube-video,amp-youtube,[data-youtube-id],[data-ytid],[data-yt-id],[data-plyr-provider=youtube]')){const d=e.dataset,i=e.getAttribute('videoid')||e.getAttribute('video-id')||d.videoid||d.youtubeId||d.ytid||d.ytId||d.plyrEmbedId;if(i)pon('m',/^[\\w-]{11}$/.test(i)?'https://www.youtube.com/embed/'+i:i,e.title||e.getAttribute('playlabel')||cerca(e))}
for(const e of q('lite-vimeo,amp-vimeo,[data-vimeo-id],[data-plyr-provider=vimeo]')){const i=e.getAttribute('videoid')||e.dataset.videoid||e.dataset.vimeoId||e.dataset.plyrEmbedId;if(/^\\d+$/.test(i))pon('m','https://player.vimeo.com/video/'+i,cerca(e))}
for(const e of q('amp-dailymotion')){const i=e.dataset.videoid;if(i)pon('m','https://www.dailymotion.com/embed/video/'+i,cerca(e))}
for(const e of q('[class*=wistia_async_]')){const m=/wistia_async_(\\w+)/.exec(e.getAttribute('class'));if(m)pon('m','https://fast.wistia.net/embed/iframe/'+m[1],cerca(e))}
for(const e of q('blockquote.twitter-tweet,blockquote.tiktok-embed,blockquote.instagram-media')){const a=[...e.querySelectorAll('a[href*="/status/"]')].at(-1);pon('m',e.cite||e.dataset.instgrmPermalink||a?.href,e.innerText)}
for(const e of q('[data-video-src],[data-video-url],[data-mp4],[data-hls],[data-m3u8],[data-file],[data-setup]')){const d=e.dataset;for(const u of[d.videoSrc,d.videoUrl,d.mp4,d.hls,d.m3u8,d.file])if(u)pon('d',u,cerca(e));try{for(const s of JSON.parse(d.setup||'{}').sources||[])pon('d',s.src,cerca(e))}catch{}}
for(const s of document.querySelectorAll('script[type="application/ld+json"]'))try{const ve=(o,n)=>{if(!o||typeof o!=='object'||n>8)return;if(Array.isArray(o))return o.slice(0,200).forEach(x=>ve(x,n+1));if(/^(VideoObject|AudioObject|Clip)$/.test([].concat(o['@type'])[0])){if(typeof o.contentUrl==='string')pon('j',o.contentUrl,o.name);else if(typeof o.embedUrl==='string')pon('m',o.embedUrl,o.name)}for(const k in o)ve(o[k],n+1)};ve(JSON.parse(s.textContent),0)}catch{}
if(top===self)for(const m of document.querySelectorAll('meta[property^="og:video"],meta[name="twitter:player"],meta[name="twitter:player:stream"]'))if(/^(og:video(:url|:secure_url)?|twitter:player(:stream)?)$/.test(m.getAttribute('property')||m.name))pon('d',m.content,document.title);
try{const j=window.jwplayer;if(j)for(const e of document.querySelectorAll('.jwplayer[id]')){const x=j(e.id);for(const i of x.getPlaylist?.()||[])pon('d',i.file||i.sources?.[0]?.file,i.title)}}catch{}
try{for(const x of window.videojs?.getAllPlayers?.()||[]){const u=x.currentSrc?.();if(u)pon('d',u,x.mediainfo?.name||cerca(x.el()),x.duration?.())}}catch{}
for(const a of q('a[href]')){if(/^https?:$/.test(a.protocol))pon('e',a.href,a.title||a.getAttribute('aria-label')||a.innerText||a.querySelector('img')?.alt)}
return JSON.stringify(r)})()`;
const conTope = (p, ms, si) => {
  let r;
  return Promise.race([
    p,
    new Promise(s => {
      r = setTimeout(s, ms, si);
    }),
  ])
    .catch(() => si)
    .finally(() => clearTimeout(r));
};
/// Un flujo HLS trae una lista maestra y otra por calidad: habiendo maestra, las sueltas sobran.
async function maestras(l, ses) {
  const f = l.filter(x => /\.m3u8([?#]|$)/i.test(x.u)).slice(0, 14);
  if (f.length < 2) return new Set();
  let hay = false;
  const sueltas = new Set();
  await Promise.all(
    f.map(x =>
      conTope(
        (async () => {
          const t = (await (await ses.fetch(x.u)).text()).slice(0, 3e5);
          if (/#EXT-X-STREAM-INF/.test(t)) hay = true;
          else if (/#EXTINF|#EXT-X-TARGETDURATION/.test(t)) sueltas.add(x.u);
        })(),
        5000,
      ),
    ),
  );
  return hay ? sueltas : new Set();
}
const nombreDe = u => {
  try {
    const x = new URL(u),
      n = decodeURIComponent(x.pathname.split('/').filter(Boolean).pop() || '');
    return (/^(index|master|playlist|manifest|video)?\.?(m3u8|mpd)?$/i.test(n) ? '' : n) || x.hostname;
  } catch {
    return u;
  }
};
/// Junta sin repetir. Cada uno: `{ url, nombre, dura, grupo, sonido, referer }`.
function suma(lista, x) {
  const w = web(x.url);
  if (
    !w ||
    lista.length >= TOPE ||
    NOES.test(x.url) ||
    /youtube(-nocookie)?\.com\/(playlist|embed\/videoseries)/.test(x.url)
  )
    return; // Una lista entera no es un vídeo: se ve abriéndola.
  const url = sin(x.url),
    k = clave(url),
    y = lista.find(y => clave(y.url) === k);
  if (BOTON.test(String(x.nombre || '').trim())) x = { ...x, flojo: true };
  if (y) {
    if (!y.nombre || (x.nombre && (x.bueno || (y.flojo && !x.flojo)))) {
      y.nombre = x.nombre || y.nombre;
      y.flojo = x.flojo;
    }
    y.dura ||= x.dura || 0;
    if (x.grupo === 'pagina') y.grupo = 'pagina';
    return;
  }
  lista.push({
    ...x,
    url,
    nombre: String(x.nombre || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160),
    dura: Number.isFinite(x.dura) && x.dura > 0 && x.dura < 1e6 ? Math.round(x.dura) : 0,
    sonido: SONIDO.test(url),
  });
}
async function deLaPagina(p) {
  const wc = p.vista?.webContents,
    l = [],
    pag = sin(p.url),
    propia = B.conocida(p.url);
  if (!wc || wc.isDestroyed()) return l;
  let marcos = [];
  try {
    marcos = wc.mainFrame.framesInSubtree.slice(0, 40);
  } catch {}
  const todo = await Promise.all(
    marcos.map(async (f, i) => {
      const s = await conTope(f.executeJavaScript(MIRA), 4000, '[]');
      let r = [];
      try {
        r = JSON.parse(s);
      } catch {}
      return (Array.isArray(r) ? r : []).map(x => ({ ...x, i, de: i ? f.url : pag }));
    }),
  );
  // El marco de un reproductor conocido ya cuenta como su vídeo: lo que lleve dentro sería el mismo repetido.
  const x = todo.flat().filter(x => x && typeof x.u === 'string' && !(x.i && deMarco(x.de)));
  const m3 = x.filter(y => FLUJO.test(y.u)),
    sobra = propia ? new Set() : await maestras([...m3, ...(p.medios || []).filter(m => m.de === pag)], wc.session);
  if (deEnlace(pag)) suma(l, { url: deMarco(pag) || pag, nombre: p.titulo, grupo: 'pagina', flojo: true });
  for (const y of x) {
    const flojo = !y.n,
      m = deMarco(y.u);
    if (m)
      suma(l, {
        url: m,
        nombre: y.n,
        dura: y.s,
        grupo: y.k === 'e' ? 'enlace' : 'pagina',
        flojo,
        referer: y.k === 'e' ? '' : y.de,
      });
    else if (y.k === 'e') {
      const e = deEnlace(y.u);
      if (e) suma(l, { url: e, nombre: y.n, grupo: 'enlace', flojo });
    } else if (y.k !== 'm' && !propia && !sobra.has(y.u))
      suma(l, { url: y.u, nombre: y.n || (y.i ? '' : p.titulo), dura: y.s, grupo: 'pagina', flojo, referer: y.de });
  }
  if (!propia)
    for (const m of p.medios || [])
      if (m.de === pag && !sobra.has(m.u))
        suma(l, { url: deMarco(m.u) || m.u, nombre: p.titulo, grupo: 'pagina', flojo: true, referer: pag });
  return l;
}
/// Lo que sabe sacar yt-dlp de la página: listas enteras y reproductores raros.
function deYtdlp(url, privada) {
  let p;
  const pr = new Promise(s => {
    p = B.lanza([
      '--ignore-config',
      '--no-warnings',
      '--flat-playlist',
      '--no-playlist',
      '--playlist-end',
      String(TOPE),
      '-J',
      '--socket-timeout',
      '12',
      ...B.entorno(privada),
      '--',
      B.deVimeo(url),
    ]);
    let t = '';
    p.stdout.on('data', b => {
      if (t.length < 3e7) t += b;
    });
    p.stderr.resume();
    p.on('error', () => s([]));
    p.on('close', () => {
      try {
        const j = JSON.parse(t),
          e = Array.isArray(j.entries) ? j.entries.filter(Boolean) : [j],
          suelto = x => x.manifest_url || x.url || x.formats?.at(-1)?.manifest_url || x.formats?.at(-1)?.url;
        // Un vídeo sin página propia se baja por su archivo; así tampoco sale dos veces.
        const dir = x =>
          /^url/.test(x._type || '')
            ? x.url
            : /^(generic|html5)/i.test(x.extractor_key || '') ||
                (Array.isArray(j.entries) && (!x.webpage_url || sin(x.webpage_url) === sin(url)))
              ? suelto(x)
              : Array.isArray(j.entries)
                ? x.webpage_url || x.url
                : url;
        s(
          e
            .map(x => ({
              url: dir(x),
              flojo: /^(generic|html5)/i.test(x.extractor_key || ''),
              bueno: !!x.extractor_key && !/^(generic|html5)/i.test(x.extractor_key),
              nombre: /^html5/i.test(x.extractor_key || '') ? String(x.title || '').replace(/ \(\d+\)$/, '') : x.title,
              dura: x.duration,
              directo: x.is_live,
              grupo: 'pagina',
              referer: url,
            }))
            .filter(x => typeof x.url === 'string' && !x.directo)
            .map(x => ({ ...x, url: deMarco(x.url) || x.url })),
        );
      } catch {
        s([]);
      }
    });
  });
  return { promesa: conTope(pr, B.PROPIAS ? 60000 : 35000, []).finally(() => B.mata(p)), corta: () => B.mata(p) };
}
const paraVer = l =>
  l.map(({ url, nombre, dura, grupo, sonido }) => ({
    nombre: nombre || nombreDe(url),
    de: D.huesped(url),
    dura,
    grupo,
    sonido,
  }));
module.exports = { apunta, lleva, deLaPagina, deYtdlp, suma, paraVer, deMarco, deEnlace };
