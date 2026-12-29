// npm run update:versions: apunta en versions.json las huellas de las versiones que diga ese archivo.
// Para actualizar algo: cambiar su «version», ejecutar esto y revisar el cambio antes de subirlo.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ, texto, versiones } from './common.mjs';

const v = versiones();
const GH = 'https://github.com';
const deLista = async (url, nombres) => {
  const l = await texto(url),
    r = {};
  for (const [clave, n] of Object.entries(nombres)) {
    const m = l.split('\n').find(x => x.trim().split(/\s+\*?/)[1] === n);
    if (!m) throw Error(`${n} no está en ${url}`);
    r[clave] = m.trim().split(/\s+/)[0].toLowerCase();
  }
  return r;
};
const electron = (e, l) =>
  deLista(
    `${GH}/castlabs/electron-releases/releases/download/v${encodeURIComponent(e.version)}/SHASUMS256.txt`,
    Object.fromEntries(l.map(x => [x, `electron-v${e.version}-${x}.zip`])),
  );
v.electron.sha256 = await electron(v.electron, [
  'linux-x64',
  'linux-arm64',
  'win32-x64',
  'win32-arm64',
  'darwin-x64',
  'darwin-arm64',
]);
// La edición de Windows 7 se presenta ante las webs con este número (windows7/adapt.py).
v.electron.chrome = +/'chromium_version':\s*'(\d+)/.exec(
  await texto(`https://raw.githubusercontent.com/electron/electron/v${v.electron.version.split('+')[0]}/DEPS`),
)[1];
v.electron7.sha256 = await electron(v.electron7, ['win32-x64', 'linux-x64']);
v.ytdlp.sha256 = await deLista(`${GH}/yt-dlp/yt-dlp/releases/download/${v.ytdlp.version}/SHA2-256SUMS`, {
  'linux-x64': 'yt-dlp_linux',
  'linux-arm64': 'yt-dlp_linux_aarch64',
  'win32-x64': 'yt-dlp.exe',
  'win32-arm64': 'yt-dlp_arm64.exe',
  darwin: 'yt-dlp_macos',
  python: 'yt-dlp',
});
v.deno.sha256 = {};
for (const [k, t] of Object.entries({
  'linux-x64': 'x86_64-unknown-linux-gnu',
  'linux-arm64': 'aarch64-unknown-linux-gnu',
  'win32-x64': 'x86_64-pc-windows-msvc',
  'win32-arm64': 'aarch64-pc-windows-msvc',
  'darwin-x64': 'x86_64-apple-darwin',
  'darwin-arm64': 'aarch64-apple-darwin',
})) {
  const s = await texto(`${GH}/denoland/deno/releases/download/v${v.deno.version}/deno-${t}.zip.sha256sum`);
  v.deno.sha256[k] = /[0-9a-f]{64}/i.exec(s)[0].toLowerCase();
}
// La versión es la última de un mes: las demás se borran a los pocos días.
{
  const l = await texto(`${GH}/yt-dlp/FFmpeg-Builds/releases/download/${v.ffmpegWindows.version}/checksums.sha256`);
  for (const [k, t] of Object.entries({ 'win32-x64': 'win64', 'win32-arm64': 'winarm64' })) {
    const [, sha, archivo] = new RegExp(`^([0-9a-f]{64})\\s+\\*?(ffmpeg-N-\\S+-${t}-gpl-shared\\.zip)$`, 'm').exec(l);
    v.ffmpegWindows.sha256[k] = { archivo, sha };
  }
}
for (const [k, a] of Object.entries({ 'darwin-arm64': 'arm64', 'darwin-x64': 'amd64' }))
  for (const n of ['ffmpeg', 'ffprobe']) {
    const s = await texto(
      `https://ffmpeg.martin-riedl.de/download/macos/${a}/${v.ffmpegMac[k].version}/${n}.zip.sha256`,
    );
    v.ffmpegMac[k].sha256[n] = /[0-9a-f]{64}/i.exec(s)[0].toLowerCase();
  }
fs.writeFileSync(path.join(RAIZ, 'versions.json'), JSON.stringify(v, null, 2) + '\n');
console.log('versions.json al día');
