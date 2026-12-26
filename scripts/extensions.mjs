// npm run build:extensions: crea app/extensions/generated/, lo que hace que las extensiones de Chrome funcionen en Electron.
import path from 'node:path';
import { RAIZ, directo, lanza } from './common.mjs';

export async function extensiones() {
  const cwd = path.join(RAIZ, 'inject', 'extensions');
  await lanza('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund', '--loglevel=error'], {
    cwd,
    shell: process.platform === 'win32',
  });
  await lanza(process.execPath, ['build.mjs'], { cwd });
}
if (directo(import.meta)) await extensiones();
