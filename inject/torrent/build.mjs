import { build } from 'esbuild';
import path from 'path';
const aqui = import.meta.dirname,
  r = await build({
    entryPoints: ['entry.js'],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node16',
    minify: true,
    legalComments: 'none',
    outfile: '../../app/downloads/webtorrent.js',
    metafile: true,
    define: { 'import.meta.url': '__aqui' },
    banner: { js: 'const __aqui=require("url").pathToFileURL(__filename).href;' },
    plugins: [
      {
        name: 'sin-nativos',
        setup(b) {
          b.onResolve({ filter: /^webrtc-polyfill$/ }, () => ({ path: path.join(aqui, 'empty.js') }));
          b.onResolve({ filter: /^utp-native$/ }, () => ({ path: path.join(aqui, 'utp.cjs') }));
        },
      },
    ],
  });
const p = new Set(
  Object.keys(r.metafile.inputs)
    .map(f => (/.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f) || [])[1])
    .filter(Boolean),
);
console.log(r.warnings.length, 'avisos;', p.size, 'paquetes');
