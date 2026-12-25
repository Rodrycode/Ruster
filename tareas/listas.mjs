// npm run listas: crea app/escudo.motor, las listas que Ruster lleva de serie, con las de hoy.
// Usa lo mismo que Ruster para ponerse al día. Los textos quedan en K/listas-iphone, con el nombre que espera movil/iphone/reglas.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { K, RAIZ, di, directo } from './comun.mjs';

const pide = createRequire(import.meta.url);
/// g: solo para lo de terceros; p: también para lo que la web carga de sí misma; d: solo sus excepciones.
const NOMBRE = { g: 'lista', p: 'firstparty', d: 'unbreak' };
export const IPHONE = path.join(K, 'listas-iphone');
export const MOTOR = path.join(RAIZ, 'app', 'escudo.motor');
export async function listas() {
  const L = pide('../app/listas.js'),
    { preparar, version } = pide('../app/motor.js');
  const { listas: l, estado } = await L.bajar(fetch, K, { version: version() });
  if (estado.fallos) throw Error(`${estado.fallos} listas no se han podido bajar`);
  preparar(MOTOR, l);
  fs.rmSync(IPHONE, { recursive: true, force: true });
  fs.mkdirSync(IPHONE, { recursive: true });
  l.forEach(([c, t], i) => fs.writeFileSync(path.join(IPHONE, `${String(i).padStart(2, '0')}_${NOMBRE[c]}.txt`), t));
  L.guardaEstado(K, estado);
  di(`escudo.motor: ${l.length} listas, ${(fs.statSync(MOTOR).size / 1e6).toFixed(1)} MB`);
}
if (directo(import.meta)) await listas();
