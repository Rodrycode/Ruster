// npm run build:web                 monta la landing en dist/web, con las descargas de la última versión publicada en GitHub
// npm run build:web -- --serve      y además la abre en http://localhost:4173
// npm run build:web -- --draft      para verla antes de publicar: vale también una versión en borrador (hace falta `gh`)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { RAIZ, di, directo, sal } from './common.mjs';

const REPO = 'Rodrycode/Ruster',
  TODAS = `https://github.com/${REPO}/releases`,
  WEB = path.join(RAIZ, 'web'),
  SALIDA = path.join(RAIZ, 'dist', 'web');
/// En el orden en que salen. `fin`: cómo acaba el nombre del archivo.
const SISTEMAS = [
  ['windows', 'Windows 10 y 11', 'Windows-10-11.exe', '64 bits. En Windows 11 está sin probar.'],
  ['mac-apple', 'Mac con chip Apple', 'Mac-Chip-Apple.dmg', 'M1 o posterior, con macOS 13 en adelante.'],
  ['mac-intel', 'Mac con Intel', 'Mac-Intel.dmg', 'Con macOS 13 en adelante.'],
  ['linux', 'Linux', 'Linux.deb', 'Debian 13 o parecido, 64 bits. Es donde más se prueba.'],
  [
    'windows7',
    'Windows 7 y 8',
    'Windows-7.exe',
    '64 bits. Sin probar en un equipo real.',
    'Su motor ya no recibe parches de seguridad: no lo uses para el banco ni para compras.',
  ],
  ['android', 'Android', 'Android.apk', 'Android 8 o posterior. Probado solo en una máquina virtual.'],
];
/// Los dibujos de cada sistema, con sus colores. Apple y Android, de Simple Icons (CC0); el pingüino de Linux, de Devicon (MIT).
const svg = x => `<svg viewBox="0 0 24 24" aria-hidden="true">${x}</svg>`,
  LOGOS = {
    windows: svg(
      '<path fill="#0078d4" d="M2 2h9.500v9.500H2zM12.500 2H22v9.500h-9.500zM2 12.500h9.500V22H2zM12.500 12.500H22V22h-9.500z"/>',
    ),
    windows7: svg(
      '<path fill="#f25022" d="M2.500 4.200l8.300-1.300v8.400H2.500z"/><path fill="#7fba00" d="M11.900 2.700L22 1.100v10.200H11.900z"/><path fill="#00a4ef" d="M2.500 12.500h8.300v8.400l-8.300-1.300z"/><path fill="#ffb900" d="M11.900 12.500H22v10.200l-10.100-1.600z"/>',
    ),
    // Dos en la misma página: cada una con su degradado.
    ...Object.fromEntries(
      ['mac-apple', 'mac-intel'].map(n => [
        n,
        svg(
          `<defs><linearGradient id="${n}" x2="0" y2="1"><stop offset="0.000" stop-color="#61bb46"/><stop offset="0.167" stop-color="#61bb46"/><stop offset="0.167" stop-color="#fdb827"/><stop offset="0.333" stop-color="#fdb827"/><stop offset="0.333" stop-color="#f5821f"/><stop offset="0.500" stop-color="#f5821f"/><stop offset="0.500" stop-color="#e03a3e"/><stop offset="0.667" stop-color="#e03a3e"/><stop offset="0.667" stop-color="#963d97"/><stop offset="0.833" stop-color="#963d97"/><stop offset="0.833" stop-color="#009ddc"/><stop offset="1.000" stop-color="#009ddc"/></linearGradient></defs><path fill="url(#${n})" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/>`,
        ),
      ]),
    ),
    linux: '<img src="img/linux.webp" width="192" height="192" alt="" />',
    android: svg(
      '<path fill="#34a853" d="M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 0 0-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 0 0-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 0 0-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z"/>',
    ),
  };
const h = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/// La más nueva que se pueda descargar, o nada. Las `0.x` van como versión previa, y `releases/latest` no las da: se pide la lista.
export const elige = (l, borrador) =>
  l
    .filter(r => (borrador || !r.draft) && /^v\d+\.\d+\.\d+$/.test(r.tag_name) && r.assets?.length)
    .sort((a, b) => {
      const [x, y] = [a, b].map(r => r.tag_name.slice(1).split('.').map(Number));
      return y[0] - x[0] || y[1] - x[1] || y[2] - x[2];
    })[0] || null;
async function versiones(borrador) {
  if (borrador) {
    const r = spawnSync('gh', ['api', `repos/${REPO}/releases`], { encoding: 'utf8' });
    if (r.status) sal('Para ver un borrador hace falta `gh`, con la sesión iniciada');
    return JSON.parse(r.stdout);
  }
  const { GITHUB_TOKEN: t } = process.env,
    r = await fetch(`https://api.github.com/repos/${REPO}/releases`, {
      headers: { accept: 'application/vnd.github+json', ...(t ? { authorization: `Bearer ${t}` } : {}) },
    });
  if (!r.ok) throw Error(`GitHub contesta ${r.status} al pedir las versiones`);
  return r.json();
}

export function descargas(r) {
  const n = r?.tag_name.slice(1),
    desarrollo = !n || n.startsWith('0.');
  const boton = `<div class="bajar-ya">
          <a class="boton" href="${r ? '#descargas' : TODAS}"${r ? ' data-hay="1"' : ''}>${r ? 'Descargar Ruster' : 'Seguir las versiones en GitHub'}</a>
          <a href="https://github.com/${REPO}">Ver el código</a>
          <small>${r ? `Versión ${h(n)}${desarrollo ? ', en desarrollo' : ''}. Para Linux, Windows y Mac.` : 'En desarrollo. Todavía no hay ninguna versión publicada.'}</small>
        </div>`;
  if (!r)
    return {
      boton,
      lista: `<p class="version">Todavía no hay ninguna versión publicada. Saldrán en <a href="${TODAS}">GitHub</a>.</p>`,
    };
  const filas = SISTEMAS.flatMap(([s, nombre, fin, nota, aviso]) => {
    const a = r.assets.find(x => x.name.endsWith('-' + fin));
    if (!a) return [];
    const mb = Math.round(a.size / 1e6);
    return `<li data-s="${s}">
            ${LOGOS[s]}
            <div><b>${nombre}</b>
            <span>${nota}${aviso ? `<span class="aviso">${aviso}</span>` : ''}</span></div>
            <a class="boton" href="${h(a.browser_download_url)}">Descargar<span class="oculto"> para ${nombre}</span><small>${path.extname(a.name)}, ${mb} MB</small></a>
          </li>`;
  });
  return {
    boton,
    lista: `<p class="version">Versión ${h(n)}.${desarrollo ? ' Ruster está en desarrollo: puede fallar. Cuando haya una versión nueva, te avisará.' : ''} <a href="${h(r.html_url)}">Qué cambia</a></p>
        <ul class="lista">
          ${filas.join('\n          ')}
        </ul>`,
  };
}
/// Siempre las mismas, en sitios que parecen al azar.
function estrellas() {
  let s = 7;
  const n = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from(
    { length: 90 },
    () =>
      `<circle cx="${Math.round(n() * 1600)}" cy="${Math.round(n() ** 1.4 * 560)}" r="${(0.7 + n() * 1.3).toFixed(1)}" opacity="${(0.35 + n() * 0.6).toFixed(2)}"/>`,
  ).join('');
}
export function monta(r) {
  const { boton, lista } = descargas(r);
  let t = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  for (const [k, v] of Object.entries({ BOTON: boton, DESCARGAS: lista, ESTRELLAS: estrellas() })) {
    // En el archivo suelto hay algo puesto, para que no se vea vacío si se abre sin montar.
    const p = t.split(new RegExp(`<!--${k}-->[^]*?<!--/${k}-->`));
    if (p.length !== 2) throw Error(`En web/index.html falta el sitio de ${k}`);
    t = p.join(v);
  }
  fs.rmSync(SALIDA, { recursive: true, force: true });
  fs.mkdirSync(SALIDA, { recursive: true });
  fs.cpSync(WEB, SALIDA, { recursive: true, filter: f => !/\.cjs$/.test(f) });
  fs.writeFileSync(path.join(SALIDA, 'index.html'), t);
}

if (directo(import.meta)) {
  const a = process.argv.slice(2),
    r = elige(await versiones(a.includes('--draft')), a.includes('--draft'));
  monta(r);
  di(r ? `con la ${r.tag_name}${r.draft ? ', que es un borrador' : ''}` : 'sin ninguna versión publicada');
  if (a.includes('--serve')) {
    const TIPOS = {
      html: 'text/html; charset=utf-8',
      css: 'text/css',
      js: 'text/javascript',
      svg: 'image/svg+xml',
      webp: 'image/webp',
      png: 'image/png',
      woff2: 'font/woff2',
    };
    http
      .createServer((q, s) => {
        // Solo archivos de dist/web. Una dirección mal escrita o una carpeta no pueden tirar el servidor.
        let f = '';
        try {
          f = path.join(
            SALIDA,
            path.normalize(decodeURIComponent(q.url.split(/[?#]/)[0])).replace(/[\\/]$/, '/index.html'),
          );
        } catch {}
        if (!f.startsWith(SALIDA + path.sep) || !fs.statSync(f, { throwIfNoEntry: false })?.isFile())
          return s.writeHead(404).end('No existe');
        s.writeHead(200, {
          'content-type': TIPOS[path.extname(f).slice(1)] || 'text/plain',
          'cache-control': 'no-store',
        });
        fs.createReadStream(f).pipe(s);
      })
      .listen(4173, '127.0.0.1', () => di('http://localhost:4173'));
  }
}
