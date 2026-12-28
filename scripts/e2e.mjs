// npm run test:e2e -- [light|dark] [grupo…] [--local]: abre Ruster y lo maneja como una persona, con Playwright.
// En Linux usa una pantalla invisible; en Mac y Windows, el contenedor. Con --local se abre en este equipo, a la vista.
// Las capturas quedan en tests/screenshots, y lo que ha dicho cada grupo, en tests/screenshots/GRUPO.txt.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AQUI, EN_CONTENEDOR, K, RAIZ, hay, programaMotor, sal } from './common.mjs';
import { contenedor } from './docker.mjs';

export const GRUPOS = [
  'windows',
  'panels',
  'side-tabs',
  'tab-groups',
  'side-tab-groups',
  'sleep',
  'split-view',
  'saved-windows',
  'pinned-startup',
  'side-windows',
  'passkeys',
  'passkeys-here',
  'side-panels',
  'side-shortcuts',
  'internal-pages',
  'reading-mode',
  'read-aloud',
  'reading-list',
  'capture',
  'capture-dense',
  'theme',
  'language',
  'home-columns',
  'home-saving',
  'home-classic',
  'bookmarks-bar',
  'clipboard',
  'extensions',
  'extensions-background',
  'extensions-api',
  'extensions-limits',
  'shortcuts',
  'private-access-settings',
  'private-access-modes',
  'no-traces-tor',
  'no-traces-private',
  'private-access-history',
  'media-button',
  'media-finder-players',
  'media-finder-page',
  'media-finder-private',
  'floating-video',
  'translate',
  'subtitles',
  'pdf',
  'window-closing',
  'browser-identity',
  'learned-sites',
  'claude-guard',
  'webassembly',
  'hostile-pages',
  'download-progress',
  'downloads',
  'torrents',
  'broken-site-ignored',
  'broken-site-detected',
  'icons',
  'shield-updating',
  'shield-unnoticed',
  'suggestions',
  'address-tabs',
  'site-data',
  'passwords',
  'addresses',
  'filling-tricks',
  'third-party-cookies',
  'address-menu',
  'private-suggestions',
  'startup-modes',
  'startup-default',
  'countries',
  'vpn',
  'vpn-refused',
  'vpn-startup',
  'tor-window',
  'https-first',
  'devices',
  'pdf-notes',
  'tv',
  'streaming-ads',
  'updates',
  'profiles',
  'sync',
  'tasks',
  'bookmark-modes',
  'leaks',
  'qr',
  'phishing',
];
/// Estos bajan vídeos de verdad: pueden fallar por la conexión o porque la web no se fíe de ella.
export const CON_INTERNET = ['media-button', 'download-progress'];

const args = process.argv.slice(2),
  aqui = args.includes('--local'),
  sinInternet = args.includes('--offline'),
  tema = args.includes('dark') ? 'dark' : 'light',
  LINUX = process.platform === 'linux';
let grupos = args.filter(a => !a.startsWith('--') && !['light', 'dark'].includes(a));
for (const g of grupos)
  if (!fs.existsSync(path.join(RAIZ, 'tests', 'e2e', `${g}.js`)))
    sal(`No hay ningún grupo «${g}». Están: ${GRUPOS.join(', ')}`);
if (!grupos.length) grupos = GRUPOS.filter(g => !sinInternet || !CON_INTERNET.includes(g));
// --shard=1/3 hace solo ese tercio, para repartirlas entre varios equipos.
const parte = args.find(a => a.startsWith('--shard='));
if (parte) {
  const [n, de] = parte.slice(8).split('/').map(Number);
  if (!(n >= 1 && n <= de)) sal(`«${parte}» no se entiende. Es así: --shard=1/3`);
  grupos = grupos.filter((_, i) => i % de === n - 1);
}

if (!aqui && !EN_CONTENEDOR && !(LINUX && ['Xvfb', 'dbus-run-session', 'gnome-keyring-daemon', 'import'].every(hay))) {
  try {
    contenedor(['bash', '-c', 'node scripts/setup.mjs && exec node scripts/e2e.mjs "$@"', 'e2e', ...args], {
      etapa: 'tests',
      env: {
        TEST_TIMEOUT: process.env.TEST_TIMEOUT,
        CONCURRENCY: process.env.CONCURRENCY,
        VERBOSE: process.env.VERBOSE,
        SLOW: process.env.SLOW,
      },
    });
    process.exit(0);
  } catch {
    process.exit(1);
  }
}

const ELECTRON = process.env.ELECTRON || programaMotor(),
  APP = path.resolve(process.env.APP || path.join(RAIZ, 'app')),
  TOPE = +(process.env.TEST_TIMEOUT || 200 * (+process.env.SLOW || 1)),
  FOTOS = path.join(RAIZ, 'tests', 'screenshots'),
  DATOS = path.join(K, 'tests');
if (!fs.existsSync(ELECTRON)) sal(`No está el motor para ${AQUI}. Ejecuta antes: npm run setup`);
fs.mkdirSync(FOTOS, { recursive: true });

function corre(grupo, pantalla) {
  const nombre = `${grupo}-${tema}`,
    casa = path.join(DATOS, `r-${nombre}`);
  fs.rmSync(casa, { recursive: true, force: true, maxRetries: 5 });
  for (const d of ['run', 'datos', 'conf', 'cache', 'perfil'])
    fs.mkdirSync(path.join(casa, d), { recursive: true, mode: 0o700 });
  const env = {
      ...process.env,
      TEST_NAME: nombre,
      THEME: tema,
      ELECTRON,
      APP,
      DATA_DIR: path.join(casa, 'perfil'),
      HOME: casa,
      USERPROFILE: casa,
    },
    guion = path.join(RAIZ, 'tests', 'e2e', `${grupo}.js`);
  let orden = [process.execPath, guion];
  const otros = [];
  if (LINUX) {
    Object.assign(env, {
      XDG_DATA_HOME: path.join(casa, 'datos'),
      XDG_CONFIG_HOME: path.join(casa, 'conf'),
      XDG_CACHE_HOME: path.join(casa, 'cache'),
      XDG_RUNTIME_DIR: path.join(casa, 'run'),
      DISPLAY: `:${pantalla}`,
      XDG_SESSION_TYPE: 'x11',
      XDG_CURRENT_DESKTOP: 'GNOME',
    });
    delete env.WAYLAND_DISPLAY;
    delete env.DBUS_SESSION_BUS_ADDRESS;
    otros.push(
      spawn('Xvfb', [`:${pantalla}`, '-screen', '0', '1400x960x24', '-extension', 'GLX'], { stdio: 'ignore' }),
    );
    const llavero = 'echo -n x | gnome-keyring-daemon --unlock --components=secrets >/dev/null 2>&1; exec "$@"';
    orden = ['dbus-run-session', 'bash', '-c', llavero, 'llavero', ...orden];
  }
  return new Promise(si => {
    setTimeout(
      () => {
        let t = '';
        const p = spawn(orden[0], orden.slice(1), {
            env,
            detached: process.platform !== 'win32',
            stdio: ['ignore', 'pipe', 'pipe'],
          }),
          junta = b => (t += b);
        p.stdout.on('data', junta);
        p.stderr.on('data', junta);
        const reloj = setTimeout(() => {
          t += `\nMAL ${nombre} no ha acabado en ${TOPE} s\n`;
          try {
            if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F']);
            else process.kill(-p.pid, 'SIGKILL');
          } catch {}
        }, TOPE * 1000);
        p.on('close', () => {
          clearTimeout(reloj);
          for (const o of otros) o.kill();
          t = t
            .split('\n')
            .filter(l => !/ERROR:|WARNING:|^dbus-daemon|^SpiRegistry/.test(l))
            .join('\n');
          fs.writeFileSync(path.join(FOTOS, `${nombre}.txt`), t);
          const bien = t.split('\n').some(l => l.startsWith(`OK ${nombre}`));
          const resumen = t.split('\n').filter(l => /^(OK|MAL) /.test(l));
          console.log(resumen.join('\n') || `MAL ${nombre} no ha dicho nada: mira tests/screenshots/${nombre}.txt`);
          si({ grupo, bien });
        });
      },
      LINUX ? 600 : 0,
    );
  });
}

const cola = grupos.map((g, i) => [g, 151 + i]),
  r = [],
  // A la vista, de uno en uno: las ventanas se quitan el foco unas a otras.
  a_la_vez = +(process.env.CONCURRENCY || (LINUX ? 4 : 1));
await Promise.all(
  Array.from({ length: a_la_vez }, async () => {
    for (let q; (q = cola.shift());) r.push(await corre(...q));
  }),
);
const mal = r.filter(x => !x.bien).map(x => x.grupo);
console.log(
  mal.length ? `\n${mal.length} de ${r.length} grupos mal: ${mal.join(', ')}` : `\nLos ${r.length} grupos, bien`,
);
process.exit(mal.length ? 1 : 0);
