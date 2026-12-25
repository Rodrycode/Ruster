// npm start: abre Ruster desde el código, con un perfil de desarrollo aparte. No toca el Ruster instalado ni sus datos.
// Lo que se ponga detrás de -- llega a Ruster: npm start -- --incognito
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { K, RAIZ, programaMotor, sal } from './comun.mjs';
import { MOTOR } from './listas.mjs';
import { montar } from './montar.mjs';

const programa = programaMotor();
for (const f of [programa, MOTOR, path.join(RAIZ, 'app', 'webtorrent.js')])
  if (!fs.existsSync(f)) sal(`Falta ${path.relative(RAIZ, f)}. Ejecuta antes: npm run preparar`);
montar();
const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;
const p = spawn(
  programa,
  [path.join(RAIZ, 'app'), `--user-data-dir=${path.join(K, 'perfil-desarrollo')}`, ...process.argv.slice(2)],
  { stdio: 'inherit', env },
);
p.on('close', c => process.exit(c ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => p.kill(s));
