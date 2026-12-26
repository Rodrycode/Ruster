'use strict';
// Lo que piden las webs: cámara, micrófono, ubicación… Se pregunta una vez y se recuerda, salvo en las privadas.
const D = require('../storage/data'),
  { deWC } = require('./window');
const PERMISOS = {
  media: 'usar la cámara o el micrófono',
  camara: 'usar la cámara',
  micro: 'usar el micrófono',
  geolocation: 'saber dónde estás',
  notifications: 'enviarte avisos',
  midi: 'usar tus aparatos MIDI',
  midiSysex: 'usar tus aparatos MIDI',
  'clipboard-read': 'leer lo que has copiado',
  openExternal: 'abrir otra aplicación',
  'window-management': 'colocar ventanas en tus pantallas',
  'idle-detection': 'saber si estás delante',
  'speaker-selection': 'elegir el altavoz',
  hid: 'usar un aparato USB',
  serial: 'usar un puerto serie',
  usb: 'usar un aparato USB',
  fileSystem: 'cambiar archivos tuyos',
};
const LIBRES = [
  'fullscreen',
  'clipboard-sanitized-write',
  'pointerLock',
  'keyboardLock',
  'mediaKeySystem',
  'display-capture',
  'storage-access',
  'top-level-storage-access',
];
const clavePermiso = (o, k, d) =>
  k === 'media'
    ? [...new Set(d.mediaTypes?.length ? d.mediaTypes : [d.mediaType || 'audio'])].map(
        t => `${o}|${t === 'video' ? 'camara' : 'micro'}`,
      )
    : [`${o}|${k}`];
async function permiso(wc, k, d, privadaSes) {
  if (LIBRES.includes(k)) return true;
  const y = deWC.get(wc),
    o = D.origen(d.requestingUrl || d.securityOrigin || wc.getURL());
  if (!y?.p || !o || !PERMISOS[k]) return false;
  const l = clavePermiso(o, k, d),
    g = D.datos().permisos;
  if (k !== 'openExternal') {
    if (l.every(x => g[x])) return true;
    if (l.some(x => g[x] === false)) return false;
  }
  if (k === 'openExternal' && Date.now() - y.p.gesto > 10000) return false;
  const que =
    k === 'media'
      ? l
          .map(x => PERMISOS[x.split('|')[1]].replace('usar ', ''))
          .join(' y ')
          .replace(/^/, 'usar ')
      : PERMISOS[k];
  const r = await y.v.pide(y.p, 'permiso', {
    origen: new URL(o).host,
    que,
    detalle: k === 'openExternal' ? String(d.externalURL || '').slice(0, 120) : '',
    unavez: k === 'openExternal',
  });
  if (r === null) return false;
  if (k !== 'openExternal' && !privadaSes) {
    l.forEach(x => {
      g[x] = !!r;
    });
    D.guardar();
  }
  return !!r;
}
module.exports = { PERMISOS, LIBRES, clavePermiso, permiso };
