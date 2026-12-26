// npm run build:inject                          crea app/preload.js a partir de inject/
// node scripts/inject.mjs android CARPETA  lo mismo para el móvil (o iphone)
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, directo } from './common.mjs';
import { movil, ordenador } from './inject-bundle.mjs';

export function montar() {
  const f = path.join(RAIZ, 'app', 'preload.js'),
    t = ordenador();
  // Solo se escribe si cambia, para no despertar a quien vigile el archivo.
  if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== t) fs.writeFileSync(f, t);
}
if (directo(import.meta)) {
  const [cual, carpeta] = process.argv.slice(2);
  if (!cual) montar();
  else for (const [n, t] of Object.entries(movil(cual))) fs.writeFileSync(path.join(carpeta, n), t);
}
