// npm run web:screens: hace las capturas de la landing (web/img) con el Ruster del código, en claro y en oscuro.
// Las webs que salen son inventadas: ni marcas de otros ni datos de nadie. Abre una ventana unos segundos, con un perfil aparte.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RAIZ, programaMotor, sal } from './common.mjs';
import { montar } from './inject.mjs';

montar();
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'ruster-web-')),
  env = { ...process.env, DATA_DIR: datos, APP: path.join(RAIZ, 'app') };
delete env.ELECTRON_RUN_AS_NODE;
const r = spawnSync(
  programaMotor(),
  ['--use-mock-keychain', '--force-device-scale-factor=2', path.join(RAIZ, 'web', 'screens.cjs')],
  {
    env,
    stdio: ['ignore', 'inherit', 'ignore'],
  },
);
fs.rmSync(datos, { recursive: true, force: true, maxRetries: 5 });
if (r.status) sal('Las capturas no han salido');
