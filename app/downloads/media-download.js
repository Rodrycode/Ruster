'use strict';
// Bajar el vídeo o la música de la página abierta, con yt-dlp y ffmpeg.
const { app, session } = require('electron'),
  { createHash } = require('crypto'),
  fs = require('fs'),
  path = require('path'),
  { spawn, spawnSync } = require('child_process');
const D = require('../storage/data'),
  F = require('./ytdlp-signature'),
  P = require('../network/proxy'),
  PP = require('../profiles/profiles'),
  R = require('../network/vpn'),
  { t } = require('../i18n'),
  { conCalma } = require('../profiles/locks');
const WEBS = [
  'youtube.com',
  'youtu.be',
  'vimeo.com',
  'dailymotion.com',
  'soundcloud.com',
  'tiktok.com',
  'instagram.com',
  'facebook.com',
  'x.com',
  'twitter.com',
  'twitch.tv',
  'rtve.es',
  'bandcamp.com',
  'mixcloud.com',
  'odysee.com',
  'streamable.com',
  'ted.com',
  'archive.org',
  'bilibili.com',
];
/// En estas, el botón solo sale en la página de un vídeo.
const SOLO = {
  'youtube.com': /^\/(watch$|(shorts|live)\/)/,
  'vimeo.com': /\/\d{5,}(\/|$)/,
  'ted.com': /^\/talks\/./,
  'archive.org': /^\/details\/./,
  'bilibili.com': /^\/(video|bangumi)\//,
  'streamable.com': /^\/\w{3,}/,
};
/// Vimeo pide cuenta en su página, pero no en su reproductor. El código de los vídeos ocultos va detrás del número.
const deVimeo = u => {
  const m =
    /^https?:\/\/(?:www\.)?vimeo\.com\/(?!ondemand)(?:[^?#]*\/)?(\d{5,})(?:\/([0-9a-f]{8,}))?\/?(?:[?#]|$)/.exec(u);
  return m ? `https://player.vimeo.com/video/${m[1]}${m[2] ? '?h=' + m[2] : ''}` : u;
};
// yt-dlp y Deno vienen dentro del instalador (scripts/tools.mjs). FFmpeg también, salvo en Linux, donde lo instala el propio paquete.
// Sin instalar, al desarrollar en Linux, se usan los de ~/.local/share/ruster/herramientas.
// En la edición de Windows 7, yt-dlp va con su Python, y QuickJS hace el papel de Deno: los otros piden Windows 10.
const WIN = process.platform === 'win32',
  DENTRO = path.join(process.resourcesPath, 'herramientas'),
  PYTHON = path.join(DENTRO, 'python', 'python.exe'),
  W7 = WIN && fs.existsSync(PYTHON),
  EXE = WIN && !W7 ? '.exe' : '',
  PROPIAS = fs.existsSync(path.join(DENTRO, 'yt-dlp' + EXE));
const carpeta = () =>
    PROPIAS
      ? path.join(PP.raiz(), 'herramientas') // La misma para todos los perfiles.
      : path.join(app.getPath('home'), '.local/share/ruster/herramientas'),
  programa = () => path.join(carpeta(), 'yt-dlp' + EXE);
/// yt-dlp se pone al día aparte de Ruster, así que trabaja una copia en los datos del usuario: dentro del programa rompería la firma del Mac.
/// Se escribe de nuevo en vez de copiarla, para que no herede la marca de «bajado de internet» con la que el Mac la bloquearía.
function prepara() {
  const de = path.join(DENTRO, 'version.txt'),
    marca = path.join(carpeta(), 'version.txt'),
    v = fs.readFileSync(de, 'utf8');
  let y = '';
  try {
    y = fs.readFileSync(marca, 'utf8');
  } catch {}
  const esta = fs.existsSync(programa());
  if (esta && y === v) return;
  try {
    fs.mkdirSync(carpeta(), { recursive: true });
    const t = `${programa()}.${process.pid}.nuevo`;
    fs.writeFileSync(t, fs.readFileSync(path.join(DENTRO, 'yt-dlp' + EXE)), { mode: 0o755 });
    fs.renameSync(t, programa());
    fs.writeFileSync(marca, v);
    fs.rmSync(programa() + '.fecha', { force: true });
  } catch (e) {
    if (!esta) throw e;
  }
}
let hay;
const posible = () =>
  (hay ??=
    PROPIAS ||
    (process.platform === 'linux' &&
      fs.existsSync(programa()) &&
      spawnSync('sh', ['-c', 'command -v ffmpeg python3']).status === 0));
const conocida = u => {
  if (!posible() || !D.origen(u)) return false;
  const { hostname: h, pathname: p } = new URL(u);
  const w = WEBS.find(w => h === w || h.endsWith('.' + w));
  return !!w && (!SOLO[w] || SOLO[w].test(p));
};
function lanza(a) {
  const px = P.descargas(),
    suyo = a.lastIndexOf('--proxy'),
    por = suyo < 0 ? px : a[suyo + 1],
    // FFmpeg no sabe salir por un SOCKS: si yt-dlp le pasara un vídeo, saldría por la conexión de verdad. Con esto no puede tocar la red.
    l = [
      ...(px ? ['--proxy', px] : []),
      ...(/^socks/.test(por) ? ['--downloader-args', 'ffmpeg_i:-protocol_whitelist file,crypto,data,pipe'] : []),
      ...a,
    ],
    op = { env: { ...process.env, PYTHONUTF8: '1' }, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true };
  if (!PROPIAS) return vigila(spawn('python3', [programa(), ...l], op), px, suyo >= 0);
  prepara(); // Se descomprime en una carpeta temporal suya, que se borra aunque se corte a medias.
  const tmp = fs.mkdtempSync(path.join(app.getPath('temp'), 'ruster-yt-'));
  Object.assign(op.env, { TEMP: tmp, TMP: tmp, TMPDIR: tmp });
  const p = W7
      ? spawn(PYTHON, ['-X', 'utf8', programa(), '--encoding', 'utf-8', ...l], op)
      : spawn(programa(), ['--encoding', 'utf-8', ...l], op),
    quita = () => fs.rm(tmp, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }, () => {});
  p.on('close', quita);
  p.on('error', quita);
  return vigila(p, px, suyo >= 0);
}
/// Lo que está en marcha. Si se enciende la VPN o cambia el proxy, lo que salía por otro sitio se corta y empieza de nuevo por el que toca.
const vivos = new Set();
function vigila(p, por, deTor) {
  if (deTor) return p;
  const x = { p, por };
  vivos.add(x);
  p.on('close', () => vivos.delete(x));
  p.on('error', () => vivos.delete(x));
  return p;
}
P.alCambiar(() => {
  for (const x of vivos)
    if (x.por !== P.descargas()) {
      vivos.delete(x);
      x.p.cortado = true;
      mata(x.p);
    }
});
/// En Windows, yt-dlp abre otros procesos y hay que cerrarlos todos.
const mata = p => {
  if (!p || p.exitCode !== null || p.signalCode) return;
  // Sin traducir.
  if (WIN)
    spawn(
      path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe'),
      ['/pid', String(p.pid), '/T', '/F'],
      { windowsHide: true, stdio: 'ignore' },
    ).on('error', () => p.kill());
  else p.kill('SIGINT');
};
let poniendo; // Una sola actualización a la vez, aunque se bajen varias cosas.
const alDia = (forzar, privada) =>
  (poniendo ||= actualiza(forzar, privada).finally(() => {
    poniendo = null;
  }));
const DIAS = 7 * 86400e3,
  ORIGEN = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/';
/// Cómo se llama en su web el que lleva cada sistema.
const NOMBRE = !PROPIAS
  ? 'yt-dlp'
  : WIN
    ? process.arch === 'arm64'
      ? 'yt-dlp_arm64.exe'
      : 'yt-dlp.exe'
    : process.platform === 'darwin'
      ? 'yt-dlp_macos'
      : process.arch === 'arm64'
        ? 'yt-dlp_linux_aarch64'
        : 'yt-dlp_linux';
/// La última versión, solo si la firman sus autores y no es más vieja que la que ya se aceptó. Si algo no cuadra, sigue la de antes.
async function trae() {
  const pide = async (n, t) => {
      const r = await session.defaultSession.fetch(ORIGEN + n, { credentials: 'omit', signal: AbortSignal.timeout(t) });
      if (!r.ok) throw Error('ha contestado ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    },
    sha = b => createHash('sha256').update(b).digest('hex'),
    marca = programa() + '.fecha',
    [lista, firma] = await Promise.all([pide('SHA2-256SUMS', 20000), pide('SHA2-256SUMS.sig', 20000)]),
    cuando = F.firmado(lista, firma),
    h = F.huella(lista, NOMBRE);
  if (!h) throw Error('no está la huella de ' + NOMBRE);
  if (cuando < (+fs.readFileSync(marca, { encoding: 'utf8', flag: 'a+' }) || 0))
    throw Error('es más vieja que la que hay');
  if (sha(await fs.promises.readFile(programa())) !== h) {
    const b = await pide(NOMBRE, 300000),
      t = programa() + '.nuevo';
    if (sha(b) !== h) throw Error('no es la que firmaron sus autores');
    await fs.promises.writeFile(t, b, { mode: 0o755 });
    await fs.promises.rename(t, programa());
  }
  fs.writeFileSync(marca, String(cuando));
}
const reciente = () => {
  try {
    return Date.now() - fs.statSync(programa() + '.fecha').mtimeMs < DIAS;
  } catch {
    return false;
  }
};
/// Una vez por semana. En las ventanas con Tor no: lo pediría la sesión normal, por la conexión de siempre.
async function actualiza(forzar, privada) {
  if (typeof privada === 'string') return;
  if (!forzar && reciente()) return;
  if (W7) return deW7();
  try {
    if (PROPIAS) prepara();
    // Si otro perfil lo acaba de hacer, ya está.
    await conCalma(programa() + '.candado', async () => {
      if (forzar || !reciente()) await trae();
    });
  } catch (e) {
    console.error('Actualizar yt-dlp:', e.message);
  }
}
/// El Python de Windows 7 no vale para todas las versiones, y solo yt-dlp sabe cuál es la última que sí: ahí se pone al día él.
const deW7 = () =>
  new Promise(s => {
    const p = lanza(['--ignore-config', '-U']);
    p.on('error', s);
    p.on('close', c => {
      if (!c) fs.writeFileSync(programa() + '.fecha', '');
      s();
    });
  });
const claro = e => {
  const m = e.toLowerCase(),
    dice = (...l) => l.some(x => m.includes(x));
  // Sin traducir lo de aquí: es lo que dice yt-dlp.
  return dice('not on whitelist', 'whitelist')
    ? t('bajar.fueraDeVpn')
    : dice('does not pass filter')
      ? t('bajar.directo')
      : dice('drm')
        ? t('bajar.protegido')
        : dice('unsupported url', 'no video', 'no media')
          ? t('bajar.nadaQueBajar')
          : dice('not a bot')
            ? t('bajar.youtubeRobot')
            : dice('sign in', 'log in', 'login', 'private', 'cookies')
              ? t('bajar.pideSesion')
              : dice('http error 404', 'http error 410')
                ? t('bajar.yaNoExiste')
                : dice('http error 403', 'http error 401')
                  ? t('bajar.noDeja')
                  : dice('http error 5')
                    ? t('bajar.webFalla')
                    : dice('resolve', 'connection', 'timed out', 'unreachable')
                      ? t('bajar.sinConexion')
                      : dice('no space')
                        ? t('comun.sinSitio')
                        : e
                            .replace(/^ERROR:/, '')
                            .trim()
                            .replace(/^\[[\w:]+\] ([^\s:]+: )?/, '')
                            .slice(0, 140) || t('idiomas.noBajado');
};
const entorno = privada => [
  '--js-runtimes',
  W7 ? 'quickjs:' + path.join(DENTRO, 'qjs.exe') : 'deno:' + path.join(PROPIAS ? DENTRO : carpeta(), 'deno' + EXE),
  ...(PROPIAS && process.platform !== 'linux' ? ['--ffmpeg-location', DENTRO] : []),
  ...(privada ? ['--no-cache-dir'] : []),
  ...(typeof privada === 'string' ? ['--proxy', privada] : []),
];
/// El nombre que se le da al archivo cuando la web no trae uno bueno; el % va doblado para que no sea una orden.
const limpio = n =>
  n
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .slice(0, 110)
    .trim()
    .replace(/%/g, '%%');
function argumentos(url, { mp3, calidad, referer, nombre }, dir, privada) {
  const a = [
    '--ignore-config',
    '--no-playlist',
    '--newline',
    '--no-colors',
    '--no-mtime',
    '--match-filter',
    '!is_live',
    '--no-quiet',
    '--progress',
    '--print',
    'before_dl:RUSTERN|%(title)s',
    '--print',
    'before_dl:RUSTERT|%(requested_formats.:.{format_id,vcodec,filesize,filesize_approx,tbr})j',
    '--progress-template',
    'RUSTER|%(info.format_id)s|%(info.vcodec)s|%(progress.downloaded_bytes)s|%(progress.total_bytes,progress.total_bytes_estimate)s|%(progress.fragment_index)s|%(progress.fragment_count)s|%(progress.speed)s|%(progress.eta)s',
    '-o',
    ((nombre && limpio(nombre)) || '%(title).150B') + '.%(ext)s',
    '-P',
    dir,
    ...(privada ? [] : ['--embed-metadata']),
    ...entorno(privada),
  ];
  if (mp3)
    a.push(
      '-f',
      'ba/b',
      '-x',
      '--audio-format',
      'mp3',
      '--audio-quality',
      calidad + 'K',
      '--embed-thumbnail',
      '--convert-thumbnails',
      'jpg',
    );
  else
    a.push(
      '-f',
      'bv*+ba/b',
      '-S',
      (calidad ? `res:${calidad}` : 'res') + ',vcodec:h264,acodec:aac',
      '--merge-output-format',
      'mp4',
      '--remux-video',
      'mp4',
    );
  const v = deVimeo(url);
  if (referer || v !== url) a.push('--referer', referer || 'https://vimeo.com/');
  return [...a, '--', v]; // La dirección va detrás de «--»: nunca se toma por una opción.
}
const decimales = (n, d) => t.numero(n, { minimumFractionDigits: d, maximumFractionDigits: d });
/// Lo que ocupa y lo que queda, como se enseña también en la lista de descargas.
const tam = n =>
  n >= 1e9
    ? decimales(n / 1e9, 2) + ' GB'
    : n >= 1e6
      ? decimales(n / 1e6, 1) + ' MB'
      : Math.max(1, Math.round(n / 1e3)) + ' kB';
const queda = s =>
  s < 60
    ? t('bajar.quedanS', { n: Math.max(1, Math.round(s)) })
    : s < 3600
      ? t('bajar.quedanMin', { n: Math.round(s / 60) })
      : s < 86400
        ? t('bajar.quedanH', { h: Math.floor(s / 3600), min: Math.round((s % 3600) / 60) })
        : '';
/// Lo que cuenta yt-dlp, en una sola barra que nunca va hacia atrás: el vídeo y el sonido se bajan por separado y cada uno pesa lo suyo.
function cuenta(avisa) {
  let partes = [],
    n = 0,
    hechas = {};
  const num = x => {
    const y = parseFloat(x);
    return y >= 0 ? y : 0;
  };
  return x => {
    if (x.startsWith('RUSTERT|')) {
      let l = null;
      try {
        l = JSON.parse(x.slice(8));
      } catch {}
      hechas = {};
      n = 0;
      partes = Array.isArray(l) ? l.filter(f => f?.format_id) : [];
      const peso = k => partes.every(f => f[k] > 0) && (f => f[k]),
        p =
          peso('filesize') ||
          (partes.every(f => f.filesize > 0 || f.filesize_approx > 0) && (f => f.filesize || f.filesize_approx)) ||
          peso('tbr') ||
          (() => 1),
        s = partes.reduce((a, f) => a + p(f), 0);
      partes = partes.map(f => ({ id: f.format_id, peso: p(f) / s }));
      return true;
    }
    if (!x.startsWith('RUSTER|')) return false;
    const [, id, vc, b, tot, fi, fc, v, eta] = x.split('|'),
      total = num(tot),
      k = num(fc) > 1 ? num(fi) / num(fc) : total ? num(b) / total : 0;
    hechas[id] = Math.min(1, Math.max(hechas[id] || 0, k));
    n = Math.max(n, partes.length > 1 ? partes.reduce((a, f) => a + f.peso * (hechas[f.id] || 0), 0) : hechas[id]);
    const sin = !total && !(num(fc) > 1),
      que = partes.length > 1 ? (vc === 'none' ? t('bajar.sonido') : t('bajar.video')) : '';
    avisa({
      n,
      sin,
      nota: [
        sin ? '' : t('comun.porciento', { n: Math.floor(n * 100) }),
        que,
        total ? t('bajar.de', { va: tam(num(b)), total: tam(total) }) : num(b) ? tam(num(b)) : '',
        num(v) ? tam(num(v)) + '/s' : '',
        num(eta) >= 1 ? queda(num(eta)) : '',
      ]
        .filter(Boolean)
        .join(' · '),
    });
    return true;
  };
}
/// La ha parado el usuario: se distingue por `cancelada`, no por lo que dice.
const cancelada = () => Object.assign(Error('cancelada'), { cancelada: true });
/// Devuelve `{ promesa, cancela }`; la promesa da el archivo ya terminado, en una carpeta temporal.
function bajar(url, que, privada, avisa) {
  const dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'ruster-'));
  let p,
    parada = false;
  const intento = () =>
    new Promise((s, n) => {
      if (parada) return n(cancelada());
      p = lanza(argumentos(url, que, dir, privada));
      let error = '',
        resto = '';
      const lleva = cuenta(avisa);
      const lee = b => {
        const l = (resto + b).split('\n');
        resto = l.pop();
        for (const x of l)
          if (x.startsWith('RUSTERN|')) avisa({ titulo: x.slice(8).trim() });
          else if (lleva(x)) continue;
          else if (/^\[(ExtractAudio|Merger|VideoRemuxer)\]/.test(x))
            avisa({
              n: 1,
              sin: true,
              nota: x.startsWith('[Ex')
                ? t('bajar.convirtiendo')
                : x.startsWith('[M')
                  ? t('bajar.uniendo')
                  : t('bajar.preparando'),
            });
          else if (x.startsWith('ERROR:') || x.includes('does not pass filter')) error = x;
      };
      p.stdout.on('data', lee);
      p.stderr.on('data', lee);
      p.on('error', n);
      p.on('close', c => {
        // Sin traducir: no se enseña, se vuelve a empezar.
        if (p.cortado && !parada) return n(Object.assign(Error('Ha cambiado la conexión'), { cortado: true }));
        const f = fs.readdirSync(dir).find(x => x.endsWith(que.mp3 ? '.mp3' : '.mp4'));
        !c && f ? s(path.join(dir, f)) : n(parada ? cancelada() : Error(error));
      });
    });
  /// Por la VPN, cuando haya conectado. Las ventanas con Tor llevan su propia salida.
  const espera = () =>
      typeof privada === 'string'
        ? null
        : R.listo().catch(e => {
            throw Object.assign(e, { claro: true }); // Ya dice qué pasa con la VPN.
          }),
    va = async () => {
      for (;;)
        try {
          await espera();
          return await intento();
        } catch (e) {
          if (!e.cortado) throw e;
        }
    };
  const promesa = Promise.resolve(espera())
    .then(() => alDia(false, privada))
    .then(va)
    .catch(async e => {
      if (!parada && /HTTP Error 403|Unable to extract|nsig|not available/.test(e.message)) {
        await alDia(true, privada);
        return va();
      }
      throw e;
    })
    .catch(e => {
      throw e.cancelada || e.claro ? e : Error(claro(e.message));
    });
  return {
    promesa,
    cancela: () => {
      parada = true;
      mata(p);
    },
    limpia: () => fs.rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 300 }, () => {}),
  };
}
module.exports = { tam, queda, cuenta, conocida, bajar, posible, deVimeo, lanza, mata, entorno, PROPIAS };
