// npm run build:torrent: crea app/downloads/webtorrent.js, el motor de torrents en un solo archivo.
import path from 'node:path';
import { RAIZ, directo, lanza } from './common.mjs';

export async function torrent() {
  const cwd = path.join(RAIZ, 'inject', 'torrent');
  await lanza('npm', ['ci', '--ignore-scripts', '--omit=optional', '--no-audit', '--no-fund', '--loglevel=error'], {
    cwd,
    shell: process.platform === 'win32',
  });
  await lanza(process.execPath, ['build.mjs'], { cwd });
}
if (directo(import.meta)) await torrent();
