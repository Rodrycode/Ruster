// npm run build:shield: compila shield/ y lo deja en app/shield/shield.wasm. Solo hace falta si se cambia algo de shield/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { K, RAIZ, di, haz } from './common.mjs';

const destino = path.join(K, 'objetos-wasm'),
  casa = process.env.CARGO_HOME || path.join(os.homedir(), '.cargo');
const sistema = haz('rustc', ['--print', 'sysroot'], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'inherit'] }).trim();
// Sin esto, dentro del archivo quedan las carpetas de quien lo compila.
const quita = [
  [casa, '/cargo'],
  [sistema, '/rust'],
  [destino, '/objetos'],
  [RAIZ, '/ruster'],
].map(([a, b]) => `--remap-path-prefix=${a}=${b}`);
haz('cargo', ['build', '--release', '--locked', '--target', 'wasm32-unknown-unknown'], {
  cwd: path.join(RAIZ, 'shield'),
  env: { ...process.env, CARGO_TARGET_DIR: destino, CARGO_ENCODED_RUSTFLAGS: quita.join('\x1f') },
});
const b = fs.readFileSync(path.join(destino, 'wasm32-unknown-unknown', 'release', 'ruster_escudo.wasm'));
if (b.includes(os.homedir())) throw Error('escudo.wasm lleva dentro la carpeta de quien lo ha compilado');
fs.writeFileSync(path.join(RAIZ, 'app', 'shield', 'shield.wasm'), b);
di(`escudo.wasm: ${(b.length / 1e6).toFixed(1)} MB. Las listas de serie van con él: npm run build:lists`);
