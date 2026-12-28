'use strict';
// ¿Quien está delante es el dueño del equipo? Se pregunta con lo que trae cada sistema antes de enseñar una contraseña guardada.
// Vale durante un minuto. Cancelar o fallar es un no; si el sistema no tiene con qué preguntar, se dice y no se simula.
const { execFile } = require('child_process'),
  fs = require('fs'),
  path = require('path');
const ACCION = 'com.yuanxrodry.ruster.claves', // packaging/com.yuanxrodry.ruster.policy
  MINUTO = 60e3;
/// Ejecuta algo del sistema y da con qué ha acabado. Nunca falla.
const corre = (f, a, env) =>
  new Promise(s =>
    execFile(f, a, { env: { ...process.env, ...env }, windowsHide: true }, (e, t) =>
      s({ n: e ? (typeof e.code === 'number' ? e.code : -1) : 0, t: String(t || '').trim() }),
    ),
  );
/// El proceso, como lo quiere polkit: con la hora a la que empezó, para que otro no se haga pasar por él.
const quien = () => {
  const l = fs.readFileSync('/proc/self/stat', 'utf8');
  return `${process.pid},${l.slice(l.lastIndexOf(')') + 2).split(' ')[19]},${process.getuid()}`;
};
/// (Sin traducir: es PowerShell.) Windows Hello, con la que trae Windows: Electron no lo tiene. `q` no lleva nada de fuera.
const hello = (q, env) =>
  corre(
    path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe'),
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$V=[Windows.Security.Credentials.UI.UserConsentVerifier,Windows.Security.Credentials.UI,ContentType=WindowsRuntime]
$T=([System.WindowsRuntimeSystemExtensions].GetMethods()|Where-Object{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1'})[0]
function Espera($o,$t){$k=$T.MakeGenericMethod($t).Invoke($null,@($o));[void]$k.Wait(-1);$k.Result}
${q}`,
    ],
    env,
  );
/// En cada sistema: `hay`, si se puede preguntar, y `pide`, que da `null` si al final no ha habido con qué.
const SISTEMAS = {
  // Touch ID o, si no lo hay, la clave de la sesión: lo elige el Mac.
  darwin: {
    hay: async () => true,
    pide: m =>
      require('electron')
        .systemPreferences.promptTouchID(m)
        .then(
          () => true,
          () => false,
        ),
  },
  // Sin traducir: es PowerShell, y lo que se pregunta ya viene traducido.
  win32: {
    hay: async () =>
      (
        await hello(
          'Espera ($V::CheckAvailabilityAsync()) ([Windows.Security.Credentials.UI.UserConsentVerifierAvailability])',
        )
      ).t === 'Available',
    pide: async m =>
      (
        await hello(
          'Espera ($V::RequestVerificationAsync($env:RUSTER_MOTIVO)) ([Windows.Security.Credentials.UI.UserConsentVerificationResult])',
          { RUSTER_MOTIVO: 'Ruster: ' + m }, // El nombre, sin traducir.
        )
      ).t === 'Verified',
  },
  // polkit: la clave del usuario, en la ventana de su escritorio. La acción la instala el paquete.
  linux: {
    hay: async () => (await corre('pkaction', ['--action-id', ACCION])).n === 0,
    pide: async () => {
      const { n } = await corre('pkcheck', ['--action-id', ACCION, '--process', quien(), '--allow-user-interaction']);
      return n === 2 ? null : n === 0; // Con 2, el escritorio no tiene quien pregunte.
    },
  },
};
const mandos = { sistema: SISTEMAS[process.platform], ahora: Date.now };
let hasta = 0,
  ahora = null,
  mirando = null;
/// ¿Se puede preguntar en este equipo? En Windows tarda un poco: se mira una vez.
const posible = () =>
  (mirando ||= (async () => {
    try {
      return !!(await mandos.sistema?.hay());
    } catch {
      return false;
    }
  })());
const olvida = () => (hasta = 0);
let vigilado = false;
/// Al bloquear el equipo, el minuto se acaba.
function vigila() {
  if (vigilado) return;
  vigilado = true;
  require('electron').powerMonitor?.on('lock-screen', olvida);
}
/// `true` si es él o si no hay con qué preguntarlo; `false`, si no. Dos a la vez son una sola pregunta.
function eres(motivo) {
  if (mandos.ahora() < hasta) return Promise.resolve(true);
  return (ahora ||= (async () => {
    try {
      vigila();
      if (!(await posible())) return true;
      const r = await mandos.sistema.pide(motivo);
      if (r === null) {
        mirando = Promise.resolve(false);
        return true;
      }
      if (r === true) hasta = mandos.ahora() + MINUTO;
      return r === true;
    } catch (e) {
      console.error('Comprobar quién es:', e.message);
      return false;
    } finally {
      ahora = null;
    }
  })());
}
/// Solo para las pruebas.
const deCero = () => ((hasta = 0), (mirando = null), (ahora = null));
module.exports = { eres, posible, olvida, mandos, SISTEMAS, deCero };
