// yt-dlp, Deno y FFmpeg: lo que hace falta para bajar vídeos. Va dentro de cada instalador y también en el motor de desarrollo.
// node scripts/tools.mjs SISTEMA CARPETA, con SISTEMA linux-x64, linux-arm64, win32-x64, win32-arm64, darwin-x64 o darwin-arm64
import fs from 'node:fs';
import path from 'node:path';
import { PIEZAS, RAIZ, baja, descomprime, di, directo, haz, texto, versiones } from './common.mjs';

const GH = 'https://github.com';
const DENO = {
  'linux-x64': 'x86_64-unknown-linux-gnu',
  'linux-arm64': 'aarch64-unknown-linux-gnu',
  'win32-x64': 'x86_64-pc-windows-msvc',
  'win32-arm64': 'aarch64-pc-windows-msvc',
  'darwin-x64': 'x86_64-apple-darwin',
  'darwin-arm64': 'aarch64-apple-darwin',
};
const YTDLP = {
  'linux-x64': 'yt-dlp_linux',
  'linux-arm64': 'yt-dlp_linux_aarch64',
  'win32-x64': 'yt-dlp.exe',
  'win32-arm64': 'yt-dlp_arm64.exe',
  'darwin-x64': 'yt-dlp_macos',
  'darwin-arm64': 'yt-dlp_macos',
};

export async function ytdlp(nombre, sha) {
  const { version } = versiones().ytdlp;
  return baja(
    `${GH}/yt-dlp/yt-dlp/releases/download/${version}/${nombre}`,
    path.join(PIEZAS, 'yt', version, nombre),
    sha,
  );
}
async function deno(cual) {
  const v = versiones().deno,
    t = DENO[cual],
    d = path.join(PIEZAS, 'deno', v.version, t),
    f = path.join(d, cual.startsWith('win32') ? 'deno.exe' : 'deno');
  const zip = await baja(
    `${GH}/denoland/deno/releases/download/v${v.version}/deno-${t}.zip`,
    `${d}.zip`,
    v.sha256[cual],
  );
  if (!fs.existsSync(f)) descomprime(zip, d);
  return f;
}
/// Quien hace el FFmpeg de Windows solo guarda sus versiones unos días, así que esta no se puede fijar: se usa la última y se compara con su lista de huellas.
async function ffmpegWindows(cual) {
  const G = `${GH}/yt-dlp/FFmpeg-Builds/releases/download/latest`,
    n = `ffmpeg-master-latest-${cual === 'win32-arm64' ? 'winarm64' : 'win64'}-gpl-shared.zip`,
    d = path.join(PIEZAS, 'ff', cual);
  if (!fs.existsSync(path.join(d, 'listo'))) {
    const sha = (await texto(`${G}/checksums.sha256`))
      .split('\n')
      .find(l => l.trim().endsWith(` ${n}`))
      ?.split(' ')[0];
    if (!sha) throw Error(`No está la huella de ${n}`);
    fs.rmSync(d, { recursive: true, force: true });
    fs.rmSync(`${d}.zip`, { force: true });
    descomprime(await baja(`${G}/${n}`, `${d}.zip`, sha), d);
    fs.writeFileSync(path.join(d, 'listo'), '');
  }
  const [dentro] = fs.readdirSync(d).filter(x => x.startsWith('ffmpeg-'));
  return path.join(d, dentro);
}
/// El de Mac no publica huellas: se comprueba la firma de Apple de su autor, Martin Riedl.
async function ffmpegMac(cual) {
  const a = cual === 'darwin-arm64' ? 'arm64' : 'amd64',
    d = path.join(PIEZAS, 'ff', cual),
    l = ['ffmpeg', 'ffprobe'].map(n => path.join(d, n));
  if (!fs.existsSync(path.join(d, 'listo'))) {
    fs.rmSync(d, { recursive: true, force: true });
    for (const n of ['ffmpeg', 'ffprobe'])
      descomprime(
        await baja(
          `https://ffmpeg.martin-riedl.de/redirect/latest/macos/${a}/release/${n}.zip`,
          path.join(d, `${n}.zip`),
        ),
        d,
      );
    if (process.platform === 'darwin')
      for (const f of l)
        haz('codesign', [
          '--verify',
          '--strict',
          '-R=anchor apple generic and certificate leaf[subject.OU] = "KU3N25YGLU"',
          f,
        ]);
    else {
      const cer = await baja(
        'https://www.apple.com/appleca/AppleIncRootCertificate.cer',
        path.join(PIEZAS, 'apple.cer'),
        'b0b1730ecbc7ff4505142c49f1295e6eda6bcaed7e2c68c5be91b5a11001f024',
      );
      haz('openssl', ['x509', '-inform', 'DER', '-in', cer, '-out', path.join(PIEZAS, 'apple.pem')]);
      haz('python3', ['-I', path.join(RAIZ, 'packaging', 'check-signature.py'), 'KU3N25YGLU', ...l], {
        env: { ...process.env, APPLE_ROOT: path.join(PIEZAS, 'apple.pem') },
      });
    }
    fs.writeFileSync(path.join(d, 'listo'), '');
  }
  return l;
}

/// Deja en la carpeta lo que necesita ese sistema.
export async function piezas(cual, carpeta) {
  if (!YTDLP[cual]) throw Error(`No hay herramientas para ${cual}`);
  const v = versiones(),
    win = cual.startsWith('win32');
  fs.mkdirSync(carpeta, { recursive: true });
  const pon = (de, n) => {
    const a = path.join(carpeta, n);
    fs.rmSync(a, { force: true });
    fs.copyFileSync(de, a);
    fs.chmodSync(a, 0o755);
  };
  const [y, d] = await Promise.all([
    ytdlp(YTDLP[cual], v.ytdlp.sha256[cual] ?? v.ytdlp.sha256[cual.split('-')[0]]),
    deno(cual),
  ]);
  pon(y, win ? 'yt-dlp.exe' : 'yt-dlp');
  pon(d, win ? 'deno.exe' : 'deno');
  // En Linux, FFmpeg lo pone el sistema.
  if (win) {
    const f = await ffmpegWindows(cual);
    for (const n of fs.readdirSync(path.join(f, 'bin'))) if (n !== 'ffplay.exe') pon(path.join(f, 'bin', n), n);
    fs.copyFileSync(path.join(f, 'LICENSE.txt'), path.join(carpeta, 'FFmpeg-LICENSE.txt'));
  }
  if (cual.startsWith('darwin')) for (const f of await ffmpegMac(cual)) pon(f, path.basename(f));
  // Si cambia, Ruster renueva la copia que trabaja en los datos del usuario.
  fs.writeFileSync(path.join(carpeta, 'version.txt'), v.ytdlp.version);
}
if (directo(import.meta)) {
  const [cual, carpeta] = process.argv.slice(2);
  await piezas(cual, path.resolve(carpeta));
  di(`herramientas de ${cual} puestas`);
}
