// npm run instaladores -- [linux windows windows7 mac-arm64 mac-x64 android iphone]: los crea en instaladores/.
// Sin decir cuáles, los cinco de ordenador. Se hacen dentro del contenedor; con --aqui, en este equipo, si es Linux y tiene lo necesario.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EN_CONTENEDOR, K, RAIZ, di, haz, lanza, sal, version } from './comun.mjs';
import { contenedor } from './contenedor.mjs';

const V = version(),
  SALIDA = path.join(RAIZ, 'instaladores'),
  ORDENADOR = ['linux', 'windows', 'windows7', 'mac-arm64', 'mac-x64'],
  TODOS = [...ORDENADOR, 'android', 'iphone'];
const args = process.argv.slice(2);
let cuales = args.filter(a => !a.startsWith('--'));
for (const c of cuales) if (!TODOS.includes(c)) sal(`No conozco «${c}». Están: ${TODOS.join(', ')}`);
if (!cuales.length) cuales = ORDENADOR;
if (!/^\d+\.\d+\.\d+$/.test(V)) sal(`La versión «${V}» de app/package.json tiene que ser de tres números`);

const sh = (f, ...a) => lanza('bash', [path.join(RAIZ, f), ...a]),
  archivo = n => path.join(SALIDA, `Ruster-${V}-${n}`);

/// En un Mac, el de iPhone se hace con su propio Xcode.
if (process.platform === 'darwin' && cuales.includes('iphone')) {
  const { IPHONE, MOTOR, listas } = await import('./listas.mjs');
  if (!fs.existsSync(IPHONE) || !fs.existsSync(MOTOR)) await listas();
  const { xtoolMac } = await import('./iphone.mjs');
  haz('bash', [path.join(RAIZ, 'movil/iphone/crear.sh'), archivo('iPhone-sin-firmar.ipa')], {
    env: { ...process.env, XTOOL: await xtoolMac(), K },
  });
  cuales = cuales.filter(c => c !== 'iphone');
}
if (cuales.length && !EN_CONTENEDOR && !args.includes('--aqui')) {
  const montajes = [],
    env = { CLAVE_NUEVA: process.env.CLAVE_NUEVA, PRUEBA: process.env.PRUEBA };
  if (cuales.includes('android')) {
    const clave = process.env.CLAVE || path.join(os.homedir(), '.config', 'ruster-firma');
    if (!fs.existsSync(path.join(clave, 'ruster.keystore')) && !process.env.CLAVE_NUEVA)
      sal(
        `No está la clave de firma en ${clave}. Pídesela a quien publica Ruster: con otra, Android no deja actualizar.\nPara hacer pruebas con una nueva: CLAVE_NUEVA=1 CLAVE=/otra/carpeta`,
      );
    fs.mkdirSync(clave, { recursive: true, mode: 0o700 });
    montajes.push([clave, '/clave', 'rw']);
    env.CLAVE = '/clave';
  }
  if (cuales.includes('iphone') && process.env.XCODE) {
    montajes.push([path.resolve(process.env.XCODE), '/xcode.xip']);
    env.XCODE = '/xcode.xip';
  }
  try {
    const etapa = cuales.some(c => !ORDENADOR.includes(c)) ? 'completo' : 'ordenador';
    contenedor(['node', 'tareas/instaladores.mjs', ...cuales], { etapa, montajes, env });
  } catch (e) {
    sal(e.message);
  }
  cuales = [];
}

if (cuales.length) {
  haz(process.execPath, [path.join(RAIZ, 'tareas/preparar.mjs')]);
  fs.mkdirSync(SALIDA, { recursive: true });
  const { motor } = await import('./motores.mjs');
  const HACE = {
    linux: async () => sh('empaquetar/linux.sh', await motor('linux-x64'), archivo('Linux.deb')),
    windows: async () => sh('empaquetar/windows.sh', await motor('win32-x64'), archivo('Windows-10-11.exe')),
    windows7: async () => {
      await (await import('./windows7.mjs')).piezas7();
      await sh('empaquetar/windows.sh', await motor('win32-x64', 'electron7'), archivo('Windows-7.exe'), '7');
    },
    'mac-arm64': async () =>
      lanza('python3', [
        '-I',
        path.join(RAIZ, 'empaquetar/mac.py'),
        await motor('darwin-arm64'),
        archivo('Mac-Chip-Apple.dmg'),
      ]),
    'mac-x64': async () =>
      lanza('python3', [
        '-I',
        path.join(RAIZ, 'empaquetar/mac.py'),
        await motor('darwin-x64'),
        archivo('Mac-Intel.dmg'),
      ]),
    android: async () => {
      await sh('movil/preparar.sh', 'android');
      await sh('movil/android/crear.sh', archivo('Android.apk'));
    },
    iphone: async () => {
      const { IPHONE, listas } = await import('./listas.mjs');
      if (!fs.existsSync(IPHONE)) await listas();
      await sh('movil/preparar.sh', 'iphone');
      await sh('movil/iphone/crear.sh', archivo('iPhone-sin-firmar.ipa'));
    },
  };
  const cola = [...cuales];
  // De tres en tres: cada uno mueve cientos de megas y más a la vez llenarían la memoria.
  await Promise.all(
    [1, 2, 3].map(async () => {
      for (let c; (c = cola.shift());) {
        di(`creando ${c}`);
        await HACE[c]();
        di(`${c}, hecho`);
      }
    }),
  );
}
for (const f of fs.readdirSync(SALIDA).filter(f => f.startsWith(`Ruster-${V}-`)))
  di(f, `${(fs.statSync(path.join(SALIDA, f)).size / 1e6).toFixed(0)} MB`);
