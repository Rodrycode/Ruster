// npm run setup: deja listo este equipo para abrir Ruster desde el código. Vale para Linux, Mac y Windows, y se puede repetir.
import fs from 'node:fs';
import path from 'node:path';
import { AQUI, K, RAIZ, di, hay, haz, recursosMotor } from './common.mjs';
import { listas, MOTOR } from './lists.mjs';
import { montar } from './inject.mjs';
import { motor } from './engines.mjs';
import { piezas } from './tools.mjs';
import { torrent } from './torrent.mjs';
import { extensiones } from './extensions.mjs';

if (process.platform === 'linux' && !hay('unzip')) throw Error('Falta unzip: sudo apt install unzip');
if (process.platform === 'linux' && !hay('ffmpeg'))
  di('aviso: sin FFmpeg no se pueden bajar vídeos (sudo apt install ffmpeg)');
if (!fs.existsSync(path.join(RAIZ, 'node_modules', '.package-lock.json')))
  haz('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: RAIZ });

montar();
// Los generados que antes estaban sueltos en app/: si se quedaran, irían dentro de los instaladores.
for (const f of ['webtorrent.js', 'escudo.motor']) fs.rmSync(path.join(RAIZ, 'app', f), { force: true });
const todo = process.argv.includes('--all'),
  falta = f => todo || !fs.existsSync(f);
// Nada de esto depende de lo demás, salvo las herramientas, que van dentro del motor.
await Promise.all([
  motor(AQUI).then(() => piezas(AQUI, path.join(recursosMotor(), 'herramientas'))),
  // Los instaladores las bajan ellos, siempre nuevas y completas.
  !process.argv.includes('--skip-lists') && falta(MOTOR) && listas({ todas: false }),
  falta(path.join(RAIZ, 'app', 'downloads', 'webtorrent.js')) && torrent(),
  falta(path.join(RAIZ, 'app', 'extensions', 'generated', 'library.js')) && extensiones(),
]);
console.log(`\nListo. Para abrir Ruster: npm start\nLo bajado está en ${K}`);
