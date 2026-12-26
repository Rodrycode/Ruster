// npm run release:key: crea el par de claves con el que se firman las versiones. Se hace una sola vez.
// La privada queda fuera del repositorio, junto a la de Android; la pública se apunta en app/updates/public-key.txt, que sí va en Git.
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RAIZ, di, directo, sal } from './common.mjs';

export const PUBLICA = path.join(RAIZ, 'app', 'updates', 'public-key.txt');
export const privada = () =>
  path.join(process.env.SIGNING_KEY_DIR || path.join(os.homedir(), '.config', 'ruster-firma'), 'actualizaciones.pem');

export function creaClave(suya, publica) {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(suya), { recursive: true, mode: 0o700 });
  // Con wx no se pisa nunca una que ya exista: sin ella, los Ruster instalados no aceptarían más versiones.
  fs.writeFileSync(suya, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600, flag: 'wx' });
  fs.appendFileSync(publica, publicKey.export({ format: 'der', type: 'spki' }).toString('base64') + '\n');
}

if (directo(import.meta)) {
  const f = privada();
  try {
    creaClave(f, PUBLICA);
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    sal(`Ya hay una clave en ${f}. No se toca: con otra, los Ruster instalados no aceptarían las versiones nuevas.`);
  }
  di('clave privada:', f);
  di('clave pública: app/updates/public-key.txt');
  console.log(
    '\nGuarda ahora una copia de la privada en un sitio seguro, fuera de este equipo y nunca en GitHub.\nSi se pierde, los Ruster instalados no podrán actualizarse solos. Si la consigue otro, podrá firmar por vosotros.\nLa pública súbela al repositorio: vale a partir de la primera versión que la lleve dentro.',
  );
}
