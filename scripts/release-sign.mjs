// npm run release:sign -- [X.Y.Z] [--folder=CARPETA]: crea update.json, con el tamaño y la huella de cada instalador, y lo firma.
// Los instaladores se bajan del borrador de Releases, y allí se suben los dos archivos. No publica nada: eso se hace a mano después.
// Con --folder usa los de esa carpeta y los deja en ella, sin tocar GitHub. Sin versión, la de app/package.json.
import { createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { di, directo, haz, huella, lee, sal, version } from './common.mjs';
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

/// Lo del borrador lo puede cambiar cualquiera con permiso para escribir en el repositorio; lo que guardó la compilación, no. Se firma solo si
/// son iguales, byte a byte.
export async function compara(borrador, compilado, v) {
  for (const e of EDICIONES) {
    const n = nombre(v, e),
      f = path.join(compilado, n);
    if (!fs.existsSync(f)) throw Error(`La compilación no guardó ${n}`);
    if ((await huella(f)) !== (await huella(path.join(borrador, n))))
      throw Error(`${n} no es el que salió de la compilación. No se firma: mira quién ha tocado el borrador.`);
  }
}
/// La compilación de esa etiqueta: que haya acabado bien y que sea del código al que apunta la etiqueta ahora.
export function deLaEtiqueta(l, v, commit) {
  const x = l.find(x => x.headBranch === `v${v}` && x.event === 'push' && x.conclusion === 'success');
  if (!x) throw Error(`No hay una compilación terminada y en verde de la etiqueta v${v}`);
  if (x.headSha !== commit)
    throw Error(`La etiqueta v${v} se ha movido después de compilar: apunta a ${commit}, y se compiló ${x.headSha}`);
  return x.databaseId;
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
    if (!suCarpeta) {
      const l = JSON.parse(
          lee('gh', [
            ...['run', 'list', ...deGitHub, '--workflow', 'installers.yml', '--branch', `v${v}`],
            ...['--json', 'databaseId,headBranch,headSha,event,conclusion'],
          ]),
        ),
        id = deLaEtiqueta(l, v, lee('gh', ['api', `repos/${REPO}/commits/v${v}`, '--jq', '.sha'])),
        otra = path.join(carpeta, 'compilado');
      di(`comparando con lo que salió de la compilación ${id}`);
      haz('gh', ['run', 'download', String(id), ...deGitHub, '--dir', otra]);
      // Cada instalador viene en su carpeta.
      for (const d of fs.readdirSync(otra))
        for (const n of fs.readdirSync(path.join(otra, d))) fs.renameSync(path.join(otra, d, n), path.join(otra, n));
      await compara(carpeta, otra, v);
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
