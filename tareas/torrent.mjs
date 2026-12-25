// npm run torrent: crea app/webtorrent.js, el motor de torrents en un solo archivo.
import path from 'node:path';
import { RAIZ, directo, lanza } from './comun.mjs';

export async function torrent() {
  const cwd = path.join(RAIZ, 'fuente', 'torrent');
  await lanza('npm', ['ci', '--ignore-scripts', '--omit=optional', '--no-audit', '--no-fund', '--loglevel=error'], {
    cwd,
    shell: process.platform === 'win32',
  });
  await lanza(process.execPath, ['monta.mjs'], { cwd });
}
if (directo(import.meta)) await torrent();
