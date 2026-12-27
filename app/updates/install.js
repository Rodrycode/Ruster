'use strict';
// Pone la versión nueva en cada sistema. Aquí llega un instalador ya comprobado; en Linux se comprueba otra vez como administrador.
const fs = require('fs'),
  path = require('path'),
  { spawn } = require('child_process');
/// Un fallo con lo que hay que decirle al usuario.
const falla = para => Object.assign(Error(para), { para });

/// Instala el .deb con Ruster abierto: si no se pone la contraseña, no se ha cerrado nada. Trabaja sobre una copia que solo puede
/// tocar el administrador, para que nadie cambie el archivo entre que se comprueba y se instala.
const LINUX = `set -e
d=$(mktemp -d); trap 'rm -rf "$d"' EXIT
cp -- "$1" "$d/ruster.deb"; chmod 755 "$d"; chmod 644 "$d/ruster.deb"
echo "$2  $d/ruster.deb" | sha256sum -c --quiet - || exit 65
export DEBIAN_FRONTEND=noninteractive
if command -v apt-get >/dev/null; then apt-get install -y "$d/ruster.deb"; else dpkg -i "$d/ruster.deb"; fi`;
/// Saca la aplicación nueva del .dmg y la deja al lado de la que hay, sin tocarla.
const MAC_SACA = `set -e
m=$(mktemp -d); trap 'hdiutil detach "$m" -quiet || hdiutil detach "$m" -force -quiet || :; rmdir "$m" || :' EXIT
hdiutil attach -nobrowse -readonly -noautoopen -mountpoint "$m" "$1" >/dev/null
rm -rf "$2"; ditto "$m/Ruster.app" "$2"; test -x "$2/Contents/MacOS/Ruster"`;
/// Con Ruster ya cerrado las cambia y la abre. Si algo falla, vuelve la que había. $1 proceso, $2 la de ahora, $3 la nueva, $4 la vieja.
const MAC_CAMBIA = `i=0
while kill -0 "$1" 2>/dev/null; do i=$((i+1)); [ $i -gt 240 ] && exit 1; sleep 0.5; done
rm -rf "$4"
if mv "$2" "$4"; then mv "$3" "$2" || mv "$4" "$2"; fi
if open "$2"; then rm -rf "$4"; elif [ -e "$4" ]; then rm -rf "$2"; mv "$4" "$2"; open "$2"; fi`;

const corre = (orden, args) =>
  new Promise((si, no) => {
    let dice = '';
    const p = spawn(orden, args, { stdio: ['ignore', 'pipe', 'pipe'] }),
      oye = b => (dice = (dice + b).slice(-3000));
    p.stdout.on('data', oye);
    p.stderr.on('data', oye);
    p.on('error', no);
    p.on('close', c => (c ? no(Object.assign(Error(`${orden}: ${c}\n${dice}`), { codigo: c })) : si()));
  });
/// Sigue vivo cuando Ruster se cierra.
const suelta = (orden, args) => {
  const e = { ...process.env };
  delete e.ELECTRON_RUN_AS_NODE;
  delete e.CHROME_DESKTOP; // La pone el motor, y con ella heredada el Ruster nuevo se cae al abrirse. Medido.
  const p = spawn(orden, args, { detached: true, stdio: 'ignore', env: e });
  p.on('error', x => console.error('Actualizar:', x.message));
  p.unref();
};
/// Abre Ruster cuando el de ahora se haya cerrado.
const reabre = (exe, pid) =>
  suelta('/bin/sh', ['-c', 'while kill -0 "$1" 2>/dev/null; do sleep 0.2; done; exec "$2"', 'ruster', pid, exe]);
const puede = (f, m) => {
  try {
    fs.accessSync(f, m);
    return true;
  } catch {
    return false;
  }
};
const app = exe => path.resolve(exe, '../../..');

/// Cómo se instala aquí, o nada si no se puede desde dentro: otra carpeta, sin permiso o sin con qué pedir la contraseña.
function modo({ plataforma = process.platform, exe = process.execPath } = {}) {
  if (plataforma === 'linux')
    return exe === '/opt/ruster/ruster' && puede('/usr/bin/pkexec', fs.constants.X_OK) ? 'linux' : '';
  if (plataforma === 'win32') return path.win32.basename(exe).toLowerCase() === 'ruster.exe' ? 'windows' : '';
  if (plataforma === 'darwin') {
    const a = app(exe); // Abierta desde el .dmg o apartada por macOS, no se puede escribir donde está.
    return a.endsWith('.app') && puede(a, fs.constants.W_OK) && puede(path.dirname(a), fs.constants.W_OK) ? 'mac' : '';
  }
  return '';
}
/// Lo que se hace con Ruster abierto. Devuelve lo que falta por hacer cuando ya se haya cerrado.
const PREPARA = {
  async linux(f, a, { exe, pid }) {
    try {
      await corre('/usr/bin/pkexec', ['/bin/sh', '-c', LINUX, 'ruster', f, a.sha256]);
    } catch (e) {
      if (e.codigo === 126 || e.codigo === 127) throw falla('No se ha instalado: hacía falta tu contraseña.');
      throw Object.assign(falla('El sistema no ha podido instalarla. Prueba dentro de un rato.'), { cause: e });
    }
    return () => reabre(exe, pid);
  },
  // El instalador espera a que Ruster se cierre, y al acabar lo abre.
  windows: async f => () => suelta(f, ['/S', '/ACTUALIZA']),
  async mac(f, a, { exe, pid }) {
    const de = app(exe),
      en = n => path.join(path.dirname(de), n),
      nueva = en('.Ruster-nueva.app');
    try {
      await corre('/bin/sh', ['-c', MAC_SACA, 'ruster', f, nueva]);
    } catch (e) {
      fs.rmSync(nueva, { recursive: true, force: true });
      throw Object.assign(
        falla('No se ha podido preparar la versión nueva. Puedes bajarla desde GitHub e instalarla a mano.'),
        { cause: e },
      );
    }
    return () => suelta('/bin/sh', ['-c', MAC_CAMBIA, 'ruster', pid, de, nueva, en('.Ruster-vieja.app')]);
  },
};
const prepara = (m, f, a, x = {}) => PREPARA[m](f, a, { exe: process.execPath, pid: String(process.pid), ...x });
module.exports = { modo, prepara, reabre, LINUX, MAC_SACA, MAC_CAMBIA };
