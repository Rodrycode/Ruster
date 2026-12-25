// npm run contenedor -- ORDEN: ejecuta algo dentro del contenedor, por ejemplo «npm run contenedor -- npm run escudo».
// Sin orden, abre una consola.
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RAIZ, directo, haz, sal } from './comun.mjs';

const NOMBRE = 'ruster-desarrollo';
export function contenedor(orden, { etapa = 'completo', montajes = [], env = {} } = {}) {
  if (spawnSync('docker', ['info'], { stdio: 'ignore' }).status !== 0)
    sal('Esto necesita Docker abierto (Docker Desktop, OrbStack, Colima o Docker de Linux).');
  // La primera vez baja mucho y puede tardar; después, si nada ha cambiado, es un segundo.
  haz('docker', ['build', '--target', etapa, '-t', `${NOMBRE}:${etapa}`, path.join(RAIZ, 'contenedor')]);
  const a = ['run', '--rm', '--init', '--shm-size=1g'];
  // Chromium crea sus propias jaulas para cada web, y Docker no lo deja de serie.
  a.push('--security-opt', 'seccomp=unconfined');
  if (process.stdin.isTTY && process.stdout.isTTY) a.push('-it');
  a.push('-v', `${RAIZ}:/ruster`, '-v', 'ruster-cache:/cache');
  // Los paquetes de npm son distintos en cada sistema: el contenedor tiene los suyos.
  a.push('-v', 'ruster-npm:/ruster/node_modules', '-v', 'ruster-npm-torrent:/ruster/fuente/torrent/node_modules');
  for (const [de, a2, modo = 'ro'] of montajes) a.push('-v', `${de}:${a2}:${modo}`);
  for (const [k, v] of Object.entries(env)) if (v !== undefined) a.push('-e', `${k}=${v}`);
  haz('docker', [...a, `${NOMBRE}:${etapa}`, ...orden]);
}
if (directo(import.meta)) {
  const o = process.argv.slice(2);
  try {
    contenedor(o.length ? o : ['bash']);
  } catch (e) {
    sal(e.message);
  }
}
