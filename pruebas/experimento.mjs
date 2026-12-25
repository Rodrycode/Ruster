import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright-core';
import { RAIZ, programaMotor } from '../tareas/comun.mjs';
for (const CON of ['nada', 'ruster'])
  for (const pw of [false, true]) {
    const DATOS = fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()), 'exp-')),
      env = { ...process.env, CON, DATOS, APP: path.join(RAIZ, 'app') },
      g = path.join(RAIZ, 'pruebas', 'experimento.js');
    console.log(`\n### ${CON}, ${pw ? 'con' : 'sin'} Playwright`);
    if (!pw) {
      const r = spawnSync(
        programaMotor(),
        ['--use-mock-keychain', '--enable-logging', '--vmodule=*download*=2,*quarantine*=2', g],
        { env, encoding: 'utf8', timeout: 60000 },
      );
      console.log(
        (r.stdout + r.stderr)
          .split('\n')
          .filter(l => /SOLO|RUSTER|ownload|uarantine|rror/.test(l))
          .slice(0, 25)
          .join('\n'),
      );
    } else {
      const a = await _electron.launch({ executablePath: programaMotor(), args: ['--use-mock-keychain', g], env });
      a.process().stdout.on('data', b => process.stdout.write(b));
      await Promise.race([new Promise(s => a.process().on('exit', s)), new Promise(s => setTimeout(s, 40000))]);
      a.process().kill();
    }
  }
process.exit(0);
