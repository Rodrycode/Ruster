import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RAIZ, programaMotor } from '../tareas/comun.mjs';
const casos = {
  mezcla: { BARRA: '/' },
  limpia: { BARRA: path.sep },
  'limpia sin proteger': { BARRA: path.sep, SIN: '1' },
};
await Promise.all(
  Object.entries(casos).map(async ([n, x]) => {
    const DATOS = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'exp-')),
      env = { ...process.env, ...x, DATOS, APP: path.join(RAIZ, 'app') };
    const p = spawn(
      programaMotor(),
      [
        '--use-mock-keychain',
        '--enable-logging',
        '--vmodule=*/download/*=3',
        path.join(RAIZ, 'pruebas', 'experimento.js'),
      ],
      { env },
    );
    let t = '';
    for (const s of [p.stdout, p.stderr]) s.on('data', b => (t += b));
    const r = setTimeout(() => p.kill(), 45000);
    await new Promise(s => p.on('close', s));
    clearTimeout(r);
    console.log(
      `\n### ${n}\n` +
        t
          .split('\n')
          .filter(l => /RES|xcep|download_(item|file|target)|nterrupt|rror/.test(l))
          .slice(0, 25)
          .join('\n'),
    );
  }),
);
