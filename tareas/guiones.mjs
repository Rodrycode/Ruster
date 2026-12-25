// Junta las piezas de fuente/ en lo que se mete en cada página. Un preload aislado no puede cargar otros archivos.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './comun.mjs';

const lee = n => fs.readFileSync(path.join(RAIZ, 'fuente', n), 'utf8');
/// Cambia algo que tiene que estar una vez, y solo una.
const cambia = (t, a, b) => {
  const p = t.split(a);
  if (p.length !== 2) throw Error(`«${a}» sale ${p.length - 1} veces y tenía que salir una`);
  return p.join(b);
};
const PUENTE = 'window.webkit?.messageHandlers?.rusterEscudo';
const enlaces = () =>
  cambia(cambia(lee('enlaces.js'), '__PARAMETROS__', lee('parametros.json')), '__REBOTES__', lee('rebotes.json'));

/// app/preload.js, para el ordenador.
export function ordenador() {
  let s = lee('preload.js');
  s = cambia(s, '__YOUTUBE__', lee('youtube.js'));
  s = cambia(s, '__MEDIOS__', lee('medios.js'));
  s = cambia(
    s,
    '__VISUAL__',
    cambia(lee('visual.js'), PUENTE, "{ postMessage: x => ipcRenderer.invoke('visual', x) }"),
  );
  return cambia(s, '__ENLACES__', enlaces());
}

const SOLO_WEB = 'if (!/^https?:$/.test(location.protocol)) return;';
/// Los de Android y iPhone. La página no se queda con el puente: en Android se guarda aquí y se quita de la vista.
/// En el iPhone, WebKit da ese mismo puente en un mundo aparte que la página no ve.
export function movil(cual) {
  const v = lee('visual.js');
  if (v.split(PUENTE).length !== 2) throw Error('el puente de visual.js ha cambiado');
  return {
    'visual.js':
      cual === 'iphone'
        ? `(() => { ${SOLO_WEB}\n${v}\n})();`
        : `(() => { ${SOLO_WEB} const P = window.rusterPuente; try { delete window.rusterPuente } catch {} if (!P) return;\n${cambia(v, PUENTE, '{ postMessage: async x => P.pide(location.href, x) }')}\n})();`,
    'comun.js': `(() => { ${SOLO_WEB} try { Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true, enumerable: true }) } catch {}\n${enlaces()}\n})();\n${lee('medios.js')}`,
    'youtube.js': lee('youtube.js'),
  };
}
