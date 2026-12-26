// El motor: Electron con Widevine, de castLabs.
import fs from 'node:fs';
import path from 'node:path';
import { PIEZAS, baja, carpetaMotor, descomprime, versiones } from './common.mjs';

const url = (v, z) =>
  `https://github.com/castlabs/electron-releases/releases/download/v${encodeURIComponent(v)}/${encodeURIComponent(z)}`;
/// Lo baja y lo descomprime. Con 'electron7', el de Windows 7.
export async function motor(cual, clave = 'electron') {
  const { version, sha256 } = versiones()[clave],
    d = carpetaMotor(clave === 'electron' ? cual : `w7-${cual}`),
    marca = path.join(d, 'ruster-version');
  if (!sha256[cual]) throw Error(`No hay motor para ${cual}`);
  if (fs.existsSync(marca) && fs.readFileSync(marca, 'utf8') === version) return d;
  const z = `electron-v${version}-${cual}.zip`,
    zip = await baja(url(version, z), path.join(PIEZAS, 'motor', z), sha256[cual]);
  fs.rmSync(d, { recursive: true, force: true });
  descomprime(zip, d);
  fs.writeFileSync(marca, version);
  return d;
}
