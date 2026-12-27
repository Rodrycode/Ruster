// Junta las piezas de inject/ en lo que se mete en cada página. Un preload aislado no puede cargar otros archivos.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ } from './common.mjs';

const lee = n => fs.readFileSync(path.join(RAIZ, 'inject', n), 'utf8');
/// Cambia algo que tiene que estar una vez, y solo una.
const cambia = (t, a, b) => {
  const p = t.split(a);
  if (p.length !== 2) throw Error(`«${a}» sale ${p.length - 1} veces y tenía que salir una`);
  return p.join(b);
};
const PUENTE = 'window.webkit?.messageHandlers?.rusterEscudo';
/// Lo que esconde los anuncios, con lo que quita los carteles dentro.
const visual = () => cambia(lee('cosmetic.js'), '__CARTELES__', lee('notices.js'));
const red = n => fs.readFileSync(path.join(RAIZ, 'app', 'network', n), 'utf8');
/// La limpieza de direcciones, sin lo de Node.
const limpiador = () => {
  const m = /^const limpiador = [^]*?^};$/m.exec(red('clean-url.js'));
  if (!m) throw Error('clean-url.js ha cambiado');
  return m[0].slice(0, -1);
};
const enlaces = () => {
  let s = cambia(lee('links.js'), '__LIMPIADOR__', limpiador());
  s = cambia(s, '__PARAMETROS__', red('tracking-params.json'));
  return cambia(s, '__REBOTES__', lee('redirects.json'));
};

/// app/preload.js, para el ordenador.
export function ordenador() {
  let s = lee('preload.js');
  s = cambia(s, '__YOUTUBE__', lee('youtube.js'));
  s = cambia(s, '__MEDIOS__', lee('media.js'));
  s = cambia(s, '__VISUAL__', cambia(visual(), PUENTE, "{ postMessage: x => ipcRenderer.invoke('visual', x) }"));
  s = cambia(s, '__DISIMULO__', lee('unnoticed.js'));
  s = cambia(s, '__PASSKEYS__', lee('passkeys.js'));
  s = cambia(s, '__FLOTANTE__', lee('floating.js'));
  s = cambia(
    s,
    '__PDF__',
    lee('pdf.js')
      .replace(/^\/\/.*\n/gm, '')
      .replace(/;\s*$/, ''),
  );
  s = cambia(s, '__TRADUCIR__', lee('translate.js'));
  s = cambia(s, '__FRAUDE__', lee('scam.js'));
  s = cambia(s, '__DIRECCIONES__', lee('address-fields.js') + lee('addresses.js'));
  s = cambia(s, '__ESCRITO__', lee('typing.js'));
  return cambia(s, '__ENLACES__', enlaces());
}

const SOLO_WEB = 'if (!/^https?:$/.test(location.protocol)) return;';
/// Los de Android y iPhone. La página no se queda con el puente: en Android se guarda aquí y se quita de la vista.
/// En el iPhone, WebKit da ese mismo puente en un mundo aparte que la página no ve.
export function movil(cual) {
  const v = visual();
  if (v.split(PUENTE).length !== 2) throw Error('el puente de cosmetic.js ha cambiado');
  return {
    'visual.js':
      cual === 'iphone'
        ? `(() => { ${SOLO_WEB}\n${v}\n})();`
        : `(() => { ${SOLO_WEB} const P = window.rusterPuente; try { delete window.rusterPuente } catch {} if (!P) return;\n${cambia(v, PUENTE, '{ postMessage: async x => P.pide(location.href, x) }')}\n})();`,
    'comun.js': `(() => { ${SOLO_WEB} try { Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true, enumerable: true }) } catch {}\n${enlaces()}\n})();\n${lee('media.js')}`,
    'youtube.js': lee('youtube.js'),
  };
}
