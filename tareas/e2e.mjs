// npm run test:e2e -- [light|dark] [grupo…] [--aqui]: abre Ruster y lo maneja como una persona, con Playwright.
// En Linux usa una pantalla invisible; en Mac y Windows, el contenedor. Con --aqui se abre en este equipo, a la vista.
// Las capturas quedan en pruebas/fotos, y lo que ha dicho cada grupo, en pruebas/fotos/GRUPO.txt.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AQUI, EN_CONTENEDOR, K, RAIZ, hay, programaMotor, sal } from './comun.mjs';
import { contenedor } from './contenedor.mjs';

export const GRUPOS =
  'ventanas paneles paginas atajos privado modos rastro rastro2 lista medios avanzada avanzada2 avanzada3 pdf cierre identidad avance descargas torrents rota rota2 novedades'.split(
    ' ',
  );
/// Estos bajan vídeos de verdad: pueden fallar por la conexión o porque la web no se fíe de ella.
export const CON_INTERNET = ['medios', 'avance'];

const args = process.argv.slice(2),
  aqui = args.includes('--aqui'),
  sinInternet = args.includes('--sin-internet'),
  tema = args.includes('dark') ? 'dark' : 'light',
  LINUX = process.platform === 'linux';
let grupos = args.filter(a => !a.startsWith('--') && !['light', 'dark'].includes(a));
for (const g of grupos)
  if (!fs.existsSync(path.join(RAIZ, 'pruebas', `${g}.js`)))
    sal(`No hay ningún grupo «${g}». Están: ${GRUPOS.join(', ')}`);
if (!grupos.length) grupos = GRUPOS.filter(g => !sinInternet || !CON_INTERNET.includes(g));
// --parte=1/3 hace solo ese tercio, para repartirlas entre varios equipos.
const parte = args.find(a => a.startsWith('--parte='));
if (parte) {
  const [n, de] = parte.slice(8).split('/').map(Number);
  if (!(n >= 1 && n <= de)) sal(`«${parte}» no se entiende. Es así: --parte=1/3`);
  grupos = grupos.filter((_, i) => i % de === n - 1);
}

if (!aqui && !EN_CONTENEDOR && !(LINUX && ['Xvfb', 'dbus-run-session', 'gnome-keyring-daemon', 'import'].every(hay))) {
  try {
    contenedor(['bash', '-c', 'node tareas/preparar.mjs && exec node tareas/e2e.mjs "$@"', 'e2e', ...args], {
      etapa: 'pruebas',
      env: {
        TOPE: process.env.TOPE,
        A_LA_VEZ: process.env.A_LA_VEZ,
        RASTRO: process.env.RASTRO,
        LENTO: process.env.LENTO,
      },
    });
    process.exit(0);
  } catch {
    process.exit(1);
  }
}

const ELECTRON = process.env.ELECTRON || programaMotor(),
  APP = path.resolve(process.env.APP || path.join(RAIZ, 'app')),
  TOPE = +(process.env.TOPE || 200 * (+process.env.LENTO || 1)),
  FOTOS = path.join(RAIZ, 'pruebas', 'fotos'),
  DATOS = path.join(K, 'pruebas');
if (!fs.existsSync(ELECTRON)) sal(`No está el motor para ${AQUI}. Ejecuta antes: npm run preparar`);
fs.mkdirSync(FOTOS, { recursive: true });

function corre(grupo, pantalla) {
  const nombre = `${grupo}-${tema}`,
    casa = path.join(DATOS, `r-${nombre}`);
  fs.rmSync(casa, { recursive: true, force: true, maxRetries: 5 });
  for (const d of ['run', 'datos', 'conf', 'cache', 'perfil'])
    fs.mkdirSync(path.join(casa, d), { recursive: true, mode: 0o700 });
  const env = {
      ...process.env,
      NOMBRE: nombre,
      TEMA: tema,
      ELECTRON,
      APP,
      DATOS: path.join(casa, 'perfil'),
      HOME: casa,
      USERPROFILE: casa,
    },
    guion = path.join(RAIZ, 'pruebas', `${grupo}.js`);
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
          console.log(resumen.join('\n') || `MAL ${nombre} no ha dicho nada: mira pruebas/fotos/${nombre}.txt`);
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
  a_la_vez = +(process.env.A_LA_VEZ || (LINUX ? 4 : 1));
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
