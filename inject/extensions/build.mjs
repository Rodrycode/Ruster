import { build } from 'esbuild';
import fs from 'fs';
import path from 'path';
const FUERA = '../../app/extensions/generated',
  de = (p, ...f) => path.join('node_modules', p, 'dist', ...f);
fs.rmSync(FUERA, { recursive: true, force: true });
await build({
  entryPoints: [de('electron-chrome-extensions', 'esm', 'index.mjs')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  minify: true,
  legalComments: 'none',
  outfile: `${FUERA}/library.js`,
  define: { 'import.meta.dirname': '__dirname', 'process.env.NODE_ENV': '"production"' },
});
// Lo que se mete en las extensiones y en la tienda. Falla si la biblioteca ha cambiado y los retoques ya no encajan.
const retoca = (f, ...l) => {
  let t = fs.readFileSync(f, 'utf8');
  for (const [a, b] of l) {
    if (t.split(a).length !== 2) throw Error(`«${a}» no sale una vez en ${f}`);
    t = t.replace(a, () => b);
  }
  return t;
};
const no = 'throw new Error("Method not implemented.");';
fs.writeFileSync(
  `${FUERA}/chrome-extension-api.preload.js`, // La biblioteca lo busca por su nombre, junto a ella.
  retoca(
    de('electron-chrome-extensions', 'chrome-extension-api.preload.js'),
    // Hay extensiones que le añaden cosas, y se paraban.
    ['Object.freeze(chrome);', ''],
    [`hasListener(callback) {\n          ${no}`, 'hasListener() {\n          return false;'],
    [`hasListeners() {\n          ${no}`, 'hasListeners() {\n          return false;'],
    // En el proceso de fondo no hay «document»: los iconos dibujados van en crudo.
    [
      'const canvas = document.createElement("canvas");',
      'let s = ""; for (const b of imageData.data) s += String.fromCharCode(b); return `mapa:${imageData.width},${imageData.height},${btoa(s)}`; const canvas = null;',
    ],
  ) + fs.readFileSync('worker.js', 'utf8'),
);
fs.writeFileSync(
  `${FUERA}/store.preload.js`,
  retoca(de('electron-chrome-web-store', 'chrome-web-store.preload.js'), ['var DEBUG = true;', 'var DEBUG = false;']),
);
console.log('extensiones: listo');
