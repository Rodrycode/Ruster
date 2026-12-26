// Lo que comparten todas las tareas. Solo usa lo que trae Node, para que «npm run setup» funcione recién clonado.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import os from 'node:os';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

export const RAIZ = path.resolve(import.meta.dirname, '..');
/// Aquí queda todo lo que se baja. Se cambia con la variable K.
export const K = process.env.K || path.join(os.homedir(), '.cache', 'ruster-chromium');
export const PIEZAS = path.join(K, 'piezas');
export const AQUI = `${process.platform}-${process.arch}`;
export const EN_CONTENEDOR = !!process.env.RUSTER_CONTENEDOR;
export const versiones = () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'versions.json'), 'utf8'));
export const version = () => JSON.parse(fs.readFileSync(path.join(RAIZ, 'app', 'package.json'), 'utf8')).version;

export const di = (...t) => console.log('·', ...t);
export function sal(motivo) {
  console.error(`\n${motivo}`);
  process.exit(1);
}

/// Ejecuta algo y se para si falla. npm es un .cmd en Windows y necesita la consola.
export function haz(orden, args = [], op = {}) {
  const r = spawnSync(orden, args, { stdio: 'inherit', shell: process.platform === 'win32' && orden === 'npm', ...op });
  if (r.error) throw r.error;
  if (r.status) throw Error(`${orden} ha acabado con el código ${r.status ?? r.signal}`);
  return r.stdout?.toString() ?? '';
}
export const lee = (orden, args, op) => haz(orden, args, { stdio: ['ignore', 'pipe', 'inherit'], ...op }).trim();
export const hay = orden =>
  spawnSync(process.platform === 'win32' ? 'where' : 'which', [orden], { stdio: 'ignore' }).status === 0;
/// Igual, pero sin esperar: para hacer varias cosas a la vez.
export const lanza = (orden, args, op) =>
  new Promise((si, no) => {
    const p = spawn(orden, args, { stdio: 'inherit', ...op });
    p.on('error', no);
    p.on('close', c => (c ? no(Error(`${orden} ${args[0] ?? ''}: código ${c}`)) : si()));
  });

export async function huella(archivo, tipo = 'sha256') {
  const h = createHash(tipo);
  await pipeline(fs.createReadStream(archivo), h);
  return h.digest('hex');
}
export async function texto(url) {
  const r = await fetch(url);
  if (!r.ok) throw Error(`${url}: ${r.status}`);
  return r.text();
}
/// Con https a secas: si la conexión se corta a mitad de un archivo grande, el fetch de Node puede tumbar el programa sin dejar reintentar.
const pide = (url, saltos = 5) =>
  new Promise((si, no) => {
    const q = https.get(url, { headers: { 'user-agent': 'ruster-setup' } }, r => {
      const { statusCode: c, headers: h } = r;
      if (c === 200) return si(r);
      r.resume();
      if (c >= 300 && c < 400 && h.location && saltos)
        return pide(new URL(h.location, url).href, saltos - 1).then(si, no);
      no(Error(`${url}: ${c}`));
    });
    q.setTimeout(60000, () => q.destroy(Error(`${url}: no contesta`)));
    q.on('error', no);
  });
/// Baja un archivo si no está ya, y comprueba su huella siempre.
export async function baja(url, destino, sha, tipo) {
  if (!fs.existsSync(destino)) {
    di('bajando', path.basename(destino));
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    const parte = `${destino}.${process.pid}.parte`;
    for (let intento = 1; ; intento++) {
      try {
        await pipeline(await pide(url), fs.createWriteStream(parte));
        break;
      } catch (e) {
        fs.rmSync(parte, { force: true });
        if (intento === 4) throw e;
        di(`se ha cortado (${e.message}); otra vez`);
        await new Promise(s => setTimeout(s, intento * 3000));
      }
    }
    fs.renameSync(parte, destino);
  }
  if (sha && (await huella(destino, tipo)) !== sha) {
    fs.rmSync(destino);
    throw Error(`La huella de ${path.basename(destino)} no es la esperada. Se ha borrado: vuelve a intentarlo.`);
  }
  return destino;
}

/// Descomprime un .zip. El tar de Mac y de Windows 10 los entiende; el de Linux no.
export function descomprime(zip, carpeta) {
  fs.mkdirSync(carpeta, { recursive: true });
  if (process.platform === 'linux') return haz('unzip', ['-oq', zip, '-d', carpeta]);
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
  return haz(tar, ['-xf', zip, '-C', carpeta]);
}

export const carpetaMotor = cual => path.join(K, `cl-${cual}`);
export const programaMotor = (cual = AQUI) =>
  path.join(
    carpetaMotor(cual),
    cual.startsWith('darwin')
      ? 'Electron.app/Contents/MacOS/Electron'
      : cual.startsWith('win32')
        ? 'electron.exe'
        : 'electron',
  );
export const recursosMotor = (cual = AQUI) =>
  path.join(carpetaMotor(cual), cual.startsWith('darwin') ? 'Electron.app/Contents/Resources' : 'resources');

/// ¿Se ha llamado a este archivo directamente, o lo usa otro?
export const directo = meta => process.argv[1] && fs.realpathSync(process.argv[1]) === meta.filename;
