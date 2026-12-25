// npm run preparar: deja listo este equipo para abrir Ruster desde el código. Vale para Linux, Mac y Windows, y se puede repetir.
import fs from 'node:fs';
import path from 'node:path';
import { AQUI, K, RAIZ, di, hay, haz, recursosMotor } from './comun.mjs';
import { listas, MOTOR } from './listas.mjs';
import { montar } from './montar.mjs';
import { motor } from './motores.mjs';
import { piezas } from './piezas.mjs';
import { torrent } from './torrent.mjs';

if (process.platform === 'linux' && !hay('unzip')) throw Error('Falta unzip: sudo apt install unzip');
if (process.platform === 'linux' && !hay('ffmpeg'))
  di('aviso: sin FFmpeg no se pueden bajar vídeos (sudo apt install ffmpeg)');
if (!fs.existsSync(path.join(RAIZ, 'node_modules', '.package-lock.json')))
  haz('npm', ['ci', '--no-audit', '--no-fund', '--loglevel=error'], { cwd: RAIZ });

montar();
const todo = process.argv.includes('--todo'),
  falta = f => todo || !fs.existsSync(f);
// Nada de esto depende de lo demás, salvo las herramientas, que van dentro del motor.
await Promise.all([
  motor(AQUI).then(() => piezas(AQUI, path.join(recursosMotor(), 'herramientas'))),
  // Los instaladores las bajan ellos, siempre nuevas y completas.
  !process.argv.includes('--sin-listas') && falta(MOTOR) && listas({ todas: false }),
  falta(path.join(RAIZ, 'app', 'webtorrent.js')) && torrent(),
]);
console.log(`\nListo. Para abrir Ruster: npm start\nLo bajado está en ${K}`);
