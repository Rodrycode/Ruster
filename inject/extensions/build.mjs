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
const no = 'throw new Error("Method not implemented.");',
  // Los avisos: con una sola escucha hacia Ruster, y que se puedan quitar y preguntar. Sin nombre, uno que nunca salta.
  AVISO = `class ExtensionEvent {
        #l = new Set();
        #oye = false;
        constructor(name) {
          this.name = name;
        }
        avisa(...a) {
          for (const f of [...this.#l])
            try {
              f(...a);
            } catch (e) {
              console.error(e);
            }
        }
        addListener(f) {
          this.#l.add(f);
          if (this.#oye || !this.name) return;
          this.#oye = true;
          electron.addExtensionListener(extensionId, this.name, (...a) => this.avisa(...a));
        }
        removeListener(f) {
          this.#l.delete(f);
        }
        hasListener(f) {
          return this.#l.has(f);
        }
        hasListeners() {
          return !!this.#l.size;
        }
        addRules(_, f) {
          f?.([]);
        }
        getRules(_, f) {
          (f || _)?.([]);
        }
        removeRules(_, f) {
          (typeof _ === 'function' ? _ : f)?.();
        }
      }
      `,
  // Con respuesta, o con el error donde lo busca la extensión: `runtime.lastError` si dio una función, y si no la promesa.
  LLAMA = `const acaba = (promesa, cb) => {
        if (!cb) return promesa;
        promesa.then(
          r => cb(r),
          e => {
            const r = chrome.runtime;
            Object.defineProperty(r, "lastError", { value: { message: e.message }, configurable: true, enumerable: true });
            try {
              cb();
            } finally {
              delete r.lastError;
            }
          },
        );
      };
      const invokeExtension2 = (fnName, opts = {}) => (...args) => {
        const cb = typeof args.at(-1) === "function" ? args.pop() : undefined;
        const { serialize, ...resto } = opts;
        if (serialize) args = serialize({ ...args[0] });
        return acaba(
          electron.invokeExtension(extensionId, fnName, resto, ...args).then(r => {
            if (r?.rusterError) throw new Error(r.rusterError);
            return r;
          }),
          cb,
        );
      };`,
  API = fs
    .readFileSync('chrome-api.js', 'utf8')
    .replace(/^\/\/.*\n/gm, '')
    .trim()
    .replace(/;$/, '');
let t = retoca(
  de('electron-chrome-extensions', 'chrome-extension-api.preload.js'),
  // Hay extensiones que le añaden cosas, y se paraban. Es el sitio para lo que falta: ya está lo de la biblioteca.
  ['Object.freeze(chrome);', ''],
  [
    'delete globalThis.electron;',
    `(${API})({ chrome, m: manifest, llama: invokeExtension2, acaba, Evento: ExtensionEvent, oculto: !globalThis.electron });\n      delete globalThis.electron;`,
  ],
  // Escribía cada llamada en la consola de la extensión.
  ['if (true) {\n        console.log(fnName, args);', 'if (false) {\n        console.log(fnName, args);'],
  ['if (true) {\n        console.log(fnName, "(result)", result);', 'if (false) {'],
  ['console.log(name, "(result)", ...args);', ''],
  [
    'console.error(e);\n        result = void 0;',
    "return { rusterError: String(e?.message || e).replace(/^Error invoking remote method '[^']*': (\\w*Error: )?/, \"\") };",
  ],
  [
    'const invokeExtension2 = (fnName, opts = {}) => (...args) => electron.invokeExtension(extensionId, fnName, opts, ...args);',
    LLAMA,
  ],
  // `storage.sync` era `storage.local`: lo de uno pisaba lo del otro. Los de Electron van por separado.
  ['managed: local,\n              sync: local', ''],
  // Una copia de `chrome.runtime` se queda sin `lastError`, que Chromium pone y quita: se completa el suyo.
  [
    `Object.defineProperty(chrome, apiName, {
          value: api.factory(baseApi),
          enumerable: true,
          configurable: true
        });`,
    `// Un documento oculto solo tiene lo que le da Chromium: con un apartado a medias, la extensión cree que está entero.
        if (!baseApi && (!globalThis.electron || apiName === "storage")) return;
        const nueva = api.factory(baseApi);
        if (baseApi) {
          for (const k of Object.keys(nueva))
            if (nueva[k] !== baseApi[k])
              Object.defineProperty(baseApi, k, { value: nueva[k], enumerable: true, configurable: true, writable: true });
        } else Object.defineProperty(chrome, apiName, { value: nueva, enumerable: true, configurable: true, writable: true });`,
  ],
  // Con Manifest V3 tiraba los iconos dibujados.
  ['if (manifest.manifest_version === 3) {', 'if (false) {'],
  // En el proceso de fondo no hay «document»: los iconos dibujados van en crudo.
  [
    'const canvas = document.createElement("canvas");',
    'let s = ""; for (const b of imageData.data) s += String.fromCharCode(b); return `mapa:${imageData.width},${imageData.height},${btoa(s)}`; const canvas = null;',
  ],
);
const [desde, hasta] = ['class ExtensionEvent {', 'class ChromeSetting {'].map(x => t.indexOf(x));
if (desde < 0 || hasta < desde || !t.slice(desde, hasta).includes(no))
  throw Error('Los avisos de la biblioteca han cambiado');
t = t.slice(0, desde) + AVISO + t.slice(hasta);
// La biblioteca lo busca por su nombre, junto a ella.
fs.writeFileSync(`${FUERA}/chrome-extension-api.preload.js`, t + fs.readFileSync('worker.js', 'utf8'));
fs.writeFileSync(
  `${FUERA}/store.preload.js`,
  retoca(de('electron-chrome-web-store', 'chrome-web-store.preload.js'), ['var DEBUG = true;', 'var DEBUG = false;']),
);
console.log('extensiones: listo');
