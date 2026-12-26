// npm run release:sign -- [X.Y.Z] [--folder=CARPETA]: crea update.json, con el tamaño y la huella de cada instalador, y lo firma.
// Los instaladores se bajan del borrador de Releases, y allí se suben los dos archivos. No publica nada: eso se hace a mano después.
// Con --folder usa los de esa carpeta y los deja en ella, sin tocar GitHub. Sin versión, la de app/package.json.
import { createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { di, directo, haz, huella, sal, version } from './common.mjs';
import { PUBLICA, privada } from './release-key.mjs';

const { EDICIONES, REPO, abre, archivo, claves, nombre, numeros } = createRequire(import.meta.url)(
  '../app/updates/manifest.js',
);

/// Deja update.json y update.json.sig en `carpeta`, junto a los cinco instaladores.
export async function firma(carpeta, v, suya, publica) {
  const l = EDICIONES.map(e => nombre(v, e)),
    faltan = l.filter(n => !fs.existsSync(path.join(carpeta, n)));
  if (faltan.length) throw Error(`Faltan instaladores: ${faltan.join(', ')}`);
  const archivos = [];
  for (const n of l) {
    const f = path.join(carpeta, n);
    archivos.push({ nombre: n, tam: fs.statSync(f).size, sha256: await huella(f) });
  }
  const b = Buffer.from(JSON.stringify({ version: v, archivos }, null, 2) + '\n'),
    s = sign(null, b, createPrivateKey(fs.readFileSync(suya))).toString('base64') + '\n';
  // Igual que lo hará Ruster: si la privada no es la pareja de la pública, se nota aquí y no en los equipos de la gente.
  try {
    const x = abre(b, s, claves(fs.readFileSync(publica, 'utf8')));
    for (const e of EDICIONES) archivo(x, v, e);
  } catch (e) {
    throw Error(`Ruster no aceptaría esta firma con la clave de app/updates/public-key.txt: ${e.message}`, {
      cause: e,
    });
  }
  fs.writeFileSync(path.join(carpeta, 'update.json'), b);
  fs.writeFileSync(path.join(carpeta, 'update.json.sig'), s);
  return archivos;
}

if (directo(import.meta)) {
  const args = process.argv.slice(2),
    suCarpeta = args.find(a => a.startsWith('--folder='))?.slice(9),
    v = args.find(a => !a.startsWith('--'))?.replace(/^v/, '') || version(),
    suya = privada();
  if (!numeros(v)) sal(`La versión «${v}» tiene que ser de tres números`);
  if (!fs.existsSync(suya))
    sal(
      `No está la clave en ${suya}. Pídesela a quien publica Ruster, o créala con «npm run release:key» si es la primera.`,
    );
  const carpeta = suCarpeta ? path.resolve(suCarpeta) : fs.mkdtempSync(path.join(os.tmpdir(), 'ruster-firma-')),
    deGitHub = ['--repo', REPO];
  let mal = '';
  try {
    if (!suCarpeta) {
      di(`bajando los instaladores del borrador v${v}`);
      haz('gh', ['release', 'download', `v${v}`, ...deGitHub, '--dir', carpeta, '--pattern', `Ruster-${v}-*`]);
    }
    for (const a of await firma(carpeta, v, suya, PUBLICA)) di(a.nombre, a.tam, a.sha256);
    if (suCarpeta) di(`hecho: ${path.join(carpeta, 'update.json')} y su firma`);
    else {
      haz('gh', [
        ...['release', 'upload', `v${v}`, ...deGitHub, '--clobber'],
        ...['update.json', 'update.json.sig'].map(n => path.join(carpeta, n)),
      ]);
      di(`subidos al borrador v${v}. Revísalo y publícalo tú: https://github.com/${REPO}/releases`);
    }
  } catch (e) {
    mal = e.message;
  }
  if (!suCarpeta) fs.rmSync(carpeta, { recursive: true, force: true });
  if (mal) sal(mal);
}
