// npm run texts                 comprueba los textos de app/i18n/ y dice cuántos quedan en español dentro del código, por archivo
// npm run texts -- ui/panel.js  y además cuáles, los de los archivos que se digan (o --all, los de todos)
// Falla si a un idioma le falta una clave o un hueco {dato}, si se usa una que no existe, si sobra, si `t` está tapada por otra variable,
// si un texto puede acabar como HTML o si vuelve a haber español en un archivo de los ya pasados.
import { Linter } from 'eslint';
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, directo } from './common.mjs';

const APP = path.join(RAIZ, 'app');
/// Los que ya sacan todos sus textos de app/i18n/. Al acabar de pasarlos todos, esto se cambia por «todos».
export const PASADOS = `capture/full-page.js
    downloads/downloads.js
    downloads/folders.js
    downloads/media-download.js
    downloads/torrent.js
    extensions/ad-blockers.js
    extensions/extensions.js
    extensions/permissions.js
    language/detect.js
    language/engine.js
    language/pieces.js
    language/subtitles.js
    language/translate-engine.js
    language/translate.js
    language/voice-engine.js
    network/cast.js
    network/countries.js
    network/learned-sites.js
    network/own-vpn.js
    network/proxy.js
    network/tor.js
    network/vpn-refused.js
    network/vpn.js
    pages/bookmarks.js
    pages/common.js
    pages/downloads.js
    pages/error.html
    pages/extension-handlers.js
    pages/extensions.js
    pages/history.js
    pages/home-classic.html
    pages/home-handlers.js
    pages/home.html
    pages/home/base.js
    pages/home/columns.js
    pages/home/drag.js
    pages/home/start.js
    pages/passwords.js
    pages/reader.html
    pages/reader.js
    pages/settings/about.js
    pages/settings/addresses.js
    pages/settings/appearance.js
    pages/settings/connection.js
    pages/settings/general.js
    pages/settings/import.js
    pages/settings/language.js
    pages/settings/languages.js
    pages/settings/menu.js
    pages/settings/privacy.js
    pages/settings/private-access.js
    pages/settings/profiles.js
    pages/settings/search-downloads.js
    pages/settings/security.js
    pages/settings/shield.js
    pages/settings/sync.js
    pages/tasks.js
    profiles/badge.js
    profiles/channel.js
    profiles/handlers.js
    profiles/locks.js
    profiles/profiles.js
    reading/article.js
    reading/reader.js
    shield/broken-site.js
    storage/addresses.js
    storage/columns.js
    storage/import-files.js
    storage/owner.js
    storage/search-engines.js
    sync/folder.js
    sync/handlers.js
    sync/sync.js
    ui/broken-site-bar.html
    ui/capture-area.html
    ui/download-rows.js
    ui/handlers.js
    ui/side-panel-bar.html
    ui/subtitles-audio.js
    ui/subtitles.html
    ui/subtitles.js
    ui/toolbar.html
    ui/toolbar.js
    ui/voice-bar.html
    ui/voice-bar.js
    updates/download.js
    updates/handlers.js
    updates/install.js
    updates/updates.js
    windows/app-menu.js
    windows/appearance.js
    windows/bookmarks-bar.js
    windows/capture.js
    windows/devices.js
    windows/extensions-bar.js
    windows/fill.js
    windows/floating-video.js
    windows/menus.js
    windows/page-events.js
    windows/passkeys.js
    windows/pdf.js
    windows/permissions.js
    windows/reading-list.js
    windows/restart.js
    windows/sleep.js
    windows/split-view.js
    windows/tab-groups.js
    windows/tabs.js
    windows/tasks.js
    windows/toolbar.js
    windows/tv.js
    windows/voice.js
    windows/web-messages.js
    windows/window.js`.split(/\s+/);
/// No llevan textos de Ruster: lo generado, lo que solo ve Claude y las listas.
const FUERA =
  /^(i18n|claude)\/|generated\/|webtorrent\.js$|^pdf\/pdf-lib\.min\.js$|^reading\/readability\/|^preload\.js$|^downloads\/(torrent-engine|ytdlp-signature)\.js$|^extensions\/(api|crx)\.js$|^shield\/(lists|lookalike)\.js$|^updates\/manifest\.js$/;
/// Nombres propios y palabras del código que parecen textos.
const PROPIOS = new Set(
  `Ruster Chromium Chrome Electron Safari Firefox Google DuckDuckGo Brave Bing Ecosia Spotify Netflix YouTube Wikipedia WhatsApp Tor VPN Claude GitHub
  WireGuard Widevine Discord Windows Linux GNOME Nautilus Dolphin Nemo Thunar Caja Finder Nitter Twitter Mullvad Proton Proxy ster Home Local Sync Enter`
    .split(/\s+/)
    .concat('Chrome Web Store', 'Hong Kong', 'Categories', 'Name', 'Microsoft', 'Extension Settings'),
);
const CLAVE = /^[a-z][\w-]*(\.[\w-]+)+$/,
  huecos = x =>
    [...new Set(Object.values(typeof x === 'string' ? [x] : x).flatMap(s => s.match(/\{\w+\}/g) || []))]
      .sort()
      .join(' ');

/// ¿Parece algo que lee una persona? Solo se mira la forma: puede señalar de más, nunca un código en minúsculas.
export function pareceTexto(s) {
  const t = s.trim();
  if (!/\p{L}{2}/u.test(t) || PROPIOS.has(t)) return false;
  if (/^(CmdOrCtrl|Cmd|Ctrl|Alt|Shift)(\+|$)/.test(t)) return false; // Una tecla.
  if (
    /^[\w.+-]*:\/\/| HTTP\/1\.1|^\w+\\\[|^[./#@<]|[{};]\s*$|=>|^\w+\(|^--|^data:|^Windows\/|^Internet Explorer\/|^(Local|Sync|Managed) Extension|";v="|^GET |^Page\.|^Espera \(|\\powershell\.exe$|^Ruster: $|^Mozilla/.test(
      t,
    )
  )
    return false;
  if (/[áéíóúñ¿¡«»…ÁÉÍÓÚÑ]/.test(t)) return true;
  if (/^\p{Lu}\p{Ll}{2,}/u.test(t) && !/^[A-Z]\w*[A-Z-]\w*$/.test(t)) return true;
  // Palabras sueltas o pegadas a un dato: «quedan », « de ». Una sola sin espacio alrededor es un código.
  return (
    /(^|\s)(de|la|el|los|las|un|una|en|y|con|sin|para|por|que|no|se|al|del|a|o|quedan?|webs?|archivos?|enlaces?)(\s|$)/.test(
      s,
    ) && /\s/.test(s)
  );
}

const CALLADO = /^(console|assert)$/;
function regla(m, web) {
  const { apunta, usa, mal } = m;
  return {
    create: ({ sourceCode: c }) => {
      /// ¿Va a la consola, es una clave de objeto, un `require` o una comparación con una tecla?
      const noSeVe = n => {
        for (let x = n, p = n.parent; p; x = p, p = p.parent) {
          if (p.type === 'CallExpression' && x !== p.callee) {
            const f = p.callee;
            // Lo que se lanza va al registro. En network/ y lo que lleva `falla` o `aviso` llega a verse.
            if (f.name === 'Error' && p.parent.type === 'ThrowStatement' && !m.erroresVistos) return true;
            if (f.name === 'require' || (f.type === 'MemberExpression' && CALLADO.test(f.object.name))) return true;
            if (
              f.type === 'MemberExpression' &&
              /^(querySelector(All)?|closest|matches|addEventListener|getPropertyValue|setHeader|executeJavaScript|appendSwitch)$/.test(
                f.property.name,
              )
            )
              return true;
          }
          if (p.type === 'BinaryExpression' && /^[!=]==?$/.test(p.operator)) return !/\s|[áéíóúñ…]/.test(n.value ?? '');
          if (p.type === 'Property' && (p.key === x || /^(className|style)$/.test(p.key.name))) return true;
          if (p.type === 'AssignmentExpression' && /^(className|cssText)$/.test(p.left.property?.name)) return true;
          if (p.type === 'MemberExpression' && p.property === x) return true;
          if (p.type === 'ExpressionStatement' && p.directive) return true;
          if (/Function|Statement$/.test(p.type)) return false;
        }
        return false;
      };
      const esT = f =>
        f.type === 'Identifier' && f.name === 't'
          ? 't'
          : f.type === 'MemberExpression' && f.object.name === 't' && f.property.name === 'partes' && 'partes';
      const tapada = n => {
        let s = c.getScope(n),
          v;
        while (s && !(v = s.set.get('t'))) s = s.upper;
        if (v && v.defs.length && !['global', 'module'].includes(v.scope.type) && v.scope.block.type !== 'Program')
          mal(n, `aquí «t» es otra cosa (línea ${v.defs[0].name.loc.start.line}): cámbiale el nombre a esa`);
      };
      const mira = n => {
        const que = esT(n.callee),
          [a, d] = n.arguments;
        if (!que || !a) return;
        // Una clave a medias: t('paises.' + x) o t(`paises.${x}`).
        const medias =
          a.type === 'TemplateLiteral' && a.expressions.length
            ? a.quasis[0].value.cooked
            : a.type === 'BinaryExpression' && a.left.type === 'Literal'
              ? a.left.value
              : null;
        const claves =
          a.type === 'Literal'
            ? [a.value]
            : a.type === 'ConditionalExpression'
              ? [a.consequent, a.alternate].filter(x => x.type === 'Literal').map(x => x.value)
              : [];
        if (medias === null && !claves.length) return;
        if (medias !== null && !/^[a-z][\w-]*\./.test(medias)) return;
        if (!claves.every(k => CLAVE.test(k))) return;
        tapada(n);
        const datos =
          d?.type === 'ObjectExpression' && d.properties.every(p => p.type === 'Property' && !p.computed)
            ? d.properties.map(p => p.key.name ?? p.key.value)
            : d
              ? null
              : [];
        for (const k of claves) usa(n, k, datos);
        if (medias !== null) usa(n, medias, null, true);
      };
      const comoHTML = (n, x) => {
        if (/\bt(\.partes)?\(/.test(c.getText(x))) mal(n, 'un texto no puede ir como HTML: usa textContent o append');
      };
      return {
        CallExpression(n) {
          mira(n);
          if (n.callee.object?.name === 't' && /^(numero|fecha|hora|momento|compara)$/.test(n.callee.property.name))
            tapada(n);
          if (/^(insertAdjacentHTML|write|setHTMLUnsafe)$/.test(n.callee.property?.name)) comoHTML(n, n);
        },
        AssignmentExpression(n) {
          if (/^(inner|outer)HTML$/.test(n.left.property?.name)) comoHTML(n, n.right);
        },
        Property(n) {
          if (n.key.name === 'innerHTML') comoHTML(n, n.value);
        },
        Literal(n) {
          if (typeof n.value !== 'string') return;
          if (CLAVE.test(n.value)) m.suelta.add(n.value); // Puede llegar a `t` por una variable.
          if (pareceTexto(n.value) && !noSeVe(n)) apunta(n, n.value);
        },
        TemplateLiteral(n) {
          const s = n.quasis.map(q => q.value.cooked).join('…');
          if (n.quasis.some(q => pareceTexto(q.value.cooked)) && !noSeVe(n)) apunta(n, s);
        },
      };
    },
  };
}
const archivos = () =>
  fs
    .readdirSync(APP, { recursive: true })
    .map(f => f.split(path.sep).join('/'))
    .filter(f => /\.(js|html)$/.test(f) && !FUERA.test(f))
    .sort();

/// Lo mira todo. Devuelve `quedan` (por archivo, lo que sigue en español) y `fallos`.
export function revisa({
  lee = f => fs.readFileSync(path.join(APP, f), 'utf8'),
  lista = archivos(),
  pasados = PASADOS,
} = {}) {
  const idiomas = fs.readdirSync(path.join(APP, 'i18n')).filter(f => f.endsWith('.json')),
    T = Object.fromEntries(idiomas.map(f => [f.slice(0, -5), JSON.parse(lee('i18n/' + f))])),
    quedan = {},
    fallos = [],
    usadas = new Set(),
    suelta = new Set(),
    prefijos = new Set();
  for (const f of lista) {
    const deHTML = f.endsWith('.html'),
      t = lee(f),
      l = (quedan[f] = []);
    const pasa = (js, menos) => {
      const lineas = js.split('\n');
      const m = {
        suelta,
        erroresVistos: f.startsWith('network/'),
        // Lo que se queda en español a propósito lleva «sin traducir» en un comentario: en su línea, en la de antes o encima de la instrucción.
        apunta: (n, s) => {
          let x = n;
          while (x.parent && !/^(Program|BlockStatement)$/.test(x.parent.type)) x = x.parent;
          const deja = i => /(\/\/|\/\*).*sin traducir/i.test(lineas[i - 1] || '');
          if ([n, x].some(y => deja(y.loc.start.line) || deja(y.loc.start.line - 1))) return;
          l.push({ linea: n.loc.start.line + menos, texto: s.replace(/\s+/g, ' ').trim() });
        },
        mal: (n, s) => fallos.push(`${f}:${n.loc.start.line + menos} ${s}`),
        usa: (n, k, datos, medias) => {
          if (medias) {
            prefijos.add(k);
            if (!Object.keys(T.es).some(x => x.startsWith(k))) m.mal(n, `no hay ningún texto que empiece por «${k}»`);
            return;
          }
          usadas.add(k);
          if (!Object.hasOwn(T.es, k)) return m.mal(n, `falta el texto «${k}»`);
          const pide = huecos(T.es[k])
              .split(' ')
              .filter(Boolean)
              .map(h => h.slice(1, -1)),
            sin = datos && [...pide, ...(typeof T.es[k] === 'object' ? ['n'] : [])].filter(h => !datos.includes(h));
          if (sin?.length) m.mal(n, `a «${k}» no se le da ${[...new Set(sin)].join(', ')}`);
        },
      };
      const r = new Linter().verify(js, {
        languageOptions: { sourceType: /^(ui|pages)\//.test(f) && !/'use strict'/.test(js) ? 'script' : 'commonjs' },
        linterOptions: { reportUnusedDisableDirectives: 'off' },
        plugins: { r: { rules: { textos: regla(m) } } },
        rules: { 'r/textos': 2 },
      });
      for (const x of r) if (x.fatal) fallos.push(`${f}:${x.line + menos} no se entiende: ${x.message}`);
    };
    if (!deHTML) {
      pasa(t, 0);
      continue;
    }
    const lineaDe = i => t.slice(0, i).split('\n').length;
    for (const m of t.matchAll(/<script>([^]*?)<\/script>/g)) pasa(m[1], lineaDe(m.index) - 1);
    // Con los mismos saltos de línea, para no perder la cuenta.
    const limpio = t.replace(/<(script|style|svg)\b[^]*?<\/\1\s*>|<!--[^]*?-->|<!doctype[^>]*>/gi, x =>
      x.replace(/[^\n]/g, ' '),
    );
    for (const m of limpio.matchAll(/\s(data-t[\w-]*)="([^"]*)"/g)) {
      usadas.add(m[2]);
      if (!Object.hasOwn(T.es, m[2])) fallos.push(`${f}:${lineaDe(m.index)} falta el texto «${m[2]}»`);
    }
    for (const m of limpio.matchAll(/\s(?:title|placeholder|aria-label|alt)="([^"]+)"|>([^<>]+)</g)) {
      const s = (m[1] ?? m[2]).trim();
      if (/\p{L}{3}/u.test(s) && !PROPIOS.has(s)) l.push({ linea: lineaDe(m.index), texto: s.replace(/\s+/g, ' ') });
    }
  }
  for (const k of suelta) if (Object.hasOwn(T.es, k)) usadas.add(k);
  for (const k of Object.keys(T.es))
    if (!usadas.has(k) && ![...prefijos].some(p => k.startsWith(p))) fallos.push(`es.json: «${k}» no se usa`);
  for (const [id, x] of Object.entries(T)) {
    for (const [k, s] of Object.entries(x)) {
      const formas = Object.values(typeof s === 'string' ? [s] : s);
      if (formas.some(y => typeof y !== 'string' || !y.trim())) fallos.push(`${id}.json: «${k}» está vacío`);
      if (typeof s === 'object' && !s.other) fallos.push(`${id}.json: a «${k}» le falta «other»`);
      if (formas.some(y => /<\/?[a-z]/i.test(y))) fallos.push(`${id}.json: «${k}» lleva HTML`);
      if (!Object.hasOwn(T.es, k)) fallos.push(`${id}.json: «${k}» no está en es.json`);
      else if (huecos(s) !== huecos(T.es[k]))
        fallos.push(
          `${id}.json: «${k}» lleva ${huecos(s) || 'ningún hueco'}, y en español ${huecos(T.es[k]) || 'ninguno'}`,
        );
    }
    for (const k of Object.keys(T.es)) if (!Object.hasOwn(x, k)) fallos.push(`${id}.json: falta «${k}»`);
  }
  for (const f of pasados)
    for (const { linea, texto } of quedan[f] || [{ linea: 0, texto: 'no existe' }])
      fallos.push(`${f}:${linea} ya estaba pasado y tiene «${texto}»`);
  return { quedan, fallos, cuantos: Object.keys(T.es).length };
}

if (directo(import.meta)) {
  const { quedan, fallos, cuantos } = revisa(),
    pide = process.argv.slice(2).map(a => a.replace(/^app\//, ''));
  let total = 0;
  for (const [f, l] of Object.entries(quedan)) {
    if (!l.length) continue;
    total += l.length;
    console.log(`${String(l.length).padStart(4)}  ${f}`);
    if (pide.includes('--all') || pide.includes(f))
      for (const { linea, texto } of l) console.log(`      ${linea}: ${texto.slice(0, 150)}`);
  }
  console.log(`\nTextos en app/i18n/: ${cuantos}. En el código quedan ${total}.`);
  if (fallos.length) console.log(`\n${fallos.length} fallos:\n${fallos.join('\n')}`);
  process.exit(fallos.length ? 1 : 0);
}
