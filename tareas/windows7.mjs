// Lo propio de la edición de Windows 7: Python, QuickJS, la biblioteca C de Microsoft y un FFmpeg compilado aquí.
// Son versiones viejas a propósito, las últimas que funcionan allí. Se crea dentro del contenedor.
import fs from 'node:fs';
import path from 'node:path';
import { K, RAIZ, baja, descomprime, haz, versiones } from './comun.mjs';
import { ytdlp } from './piezas.mjs';

const PIEZAS7 = {
  'py.zip': [
    'https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip',
    '009d6bf7e3b2ddca3d784fa09f90fe54336d5b60f0e0f305c37f400bf83cfd3b',
  ],
  'qjs.exe': [
    'https://github.com/quickjs-ng/quickjs/releases/download/v0.19.0/qjs-windows-x86_64.exe',
    'b1315b129faab4fd7fa466946289f33446917476e86cbb5ad523124318e6628c',
  ],
  'net.zip': [
    'https://www.nuget.org/api/v2/package/Microsoft.NETCore.App.Runtime.win-x64/6.0.36',
    '2e68c0f4f4022b92469b32a7626090f9c57ffc5a7858008fa44df33d0d9cae97',
  ],
  'certifi.whl': [
    'https://files.pythonhosted.org/packages/6d/39/5eec3296860b94ac20bb8ed807725b88f6adfab3f343df592afd975f5f86/certifi-2026.11.20-py3-none-any.whl',
    '7422df25243767b9877031a2248cb14d09ddac9beee846f4cef3d5c9191d488f',
  ],
  'lame.tar.gz': [
    'https://deb.debian.org/debian/pool/main/l/lame/lame_3.100.orig.tar.gz',
    'ddfe36cab873794038ae2c1210557ad34857a4b6bdc515785d1da9e175b1da1e',
  ],
  'ffmpeg-9.1.tar.xz': [
    'https://ffmpeg.org/releases/ffmpeg-9.1.tar.xz',
    '1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433',
  ],
};
export async function piezas7() {
  const W = path.join(K, 'w7'),
    en = n => path.join(W, n);
  await Promise.all(Object.entries(PIEZAS7).map(([n, [url, sha]]) => baja(url, en(n), sha)));
  fs.copyFileSync(await ytdlp('yt-dlp', versiones().ytdlp.sha256.python), en('yt-dlp'));
  if (!fs.existsSync(en('py'))) descomprime(en('py.zip'), en('py'));
  haz('unzip', ['-ojq', en('net.zip'), '*/native/api-ms-win-crt-*', '*/native/ucrtbase.dll', '-d', en('ucrt')]);
  fs.mkdirSync(en('zz'), { recursive: true });
  for (const f of ['include/zlib.h', 'include/zconf.h', 'lib/libz.a'])
    fs.copyFileSync(path.join('/usr/x86_64-w64-mingw32', f), en(`zz/${path.basename(f)}`));
  // Tarda unos minutos, pero solo la primera vez.
  if (!fs.existsSync(en('ffmpeg.exe'))) haz('bash', [path.join(RAIZ, 'windows7', 'ffmpeg.sh'), W]);
}
