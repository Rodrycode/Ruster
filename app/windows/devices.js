'use strict';
// Elegir el aparato cuando una web pide uno USB, HID o un puerto serie. El motor no enseña ninguna lista: aquí se elige, y el permiso
// vale para ese aparato y esa web, no para los demás.
const fs = require('fs'),
  path = require('path'),
  { session, webContents } = require('electron');
const D = require('../storage/data'),
  { deWC } = require('./window'),
  { t } = require('../i18n');
const TIPOS = ['usb', 'hid', 'serial'],
  AYUDA = 'https://github.com/Rodrycode/Ruster#un-aparato-no-conecta-en-linux';

/// Los números llegan como número o, en los puertos serie, como texto.
const num = x => (x === undefined || x === null || x === '' ? null : Number(x)),
  hex = n => n.toString(16).padStart(4, '0');
/// Lo que distingue a un aparato la próxima vez que se enchufe. Sin número de serie no hay forma: habría que fiarse de cualquiera igual.
const ficha = (tipo, d) => ({
  tipo,
  v: num(d.vendorId),
  p: num(d.productId),
  serie: String(d.serialNumber || d.deviceInstanceId || ''),
});
const mismo = (a, b) => !!a.serie && ['tipo', 'v', 'p', 'serie'].every(k => a[k] === b[k]);
const idDe = (tipo, d) => String((tipo === 'serial' ? d.portId : d.deviceId) || '');
const nombre = (tipo, d) =>
  String(
    (tipo === 'hid'
      ? d.name
      : tipo === 'usb'
        ? d.productName || d.manufacturerName
        : d.displayName || path.basename(String(d.portName || ''))) || '',
  )
    .trim()
    .slice(0, 80) || t('aparatos.sinNombre');
const detalle = (tipo, d) =>
  [
    tipo === 'serial' ? path.basename(String(d.portName || '')) : tipo === 'usb' && d.manufacturerName,
    num(d.vendorId) !== null && `${hex(num(d.vendorId))}:${hex(num(d.productId) || 0)}`,
  ]
    .filter(Boolean)
    .join(' · ')
    .slice(0, 120);

/// Las llaves de seguridad y los teclados no se dan a ninguna web: con ellos podría entrar en cuentas ajenas o leer lo que se escribe.
/// El motor ya quita muchos; esto no depende de su lista. Los teclados que se configuran desde una web lo hacen por otra vía suya, que
/// sale aparte y sí se puede elegir.
const FIDO = 0xf1d0,
  LLAVES = [0x1050, 0x096e, 0x349e, 0x20a0]; // Yubico, Feitian, Token2 y Nitrokey.
const colecciones = l => (l || []).flatMap(c => [c, ...colecciones(c.children)]);
function prohibido(tipo, d) {
  if (LLAVES.includes(num(d.vendorId))) return true;
  if (tipo === 'hid')
    return colecciones(d.collections).some(
      c => c.usagePage === FIDO || c.usagePage === 7 || (c.usagePage === 1 && [6, 7].includes(c.usage)),
    );
  if (tipo !== 'usb') return false;
  // Solo HID (3) o tarjeta (11): un teclado, un ratón o una llave. Lo que tenga de útil se pide como HID.
  const l = [d.configuration, ...(d.configurations || [])]
    .flatMap(c => c?.interfaces || [])
    .flatMap(i => [i.alternate, ...(i.alternates || [])])
    .filter(Boolean)
    .map(a => a.interfaceClass);
  return l.length > 0 && l.every(c => c === 3 || c === 11);
}

/// En Linux, los aparatos son archivos y pueden ser solo del administrador. Devuelve cuál no se puede abrir, o nada.
function sinAcceso(tipo, d, raiz = '/') {
  const lee = f => {
      try {
        return fs.readFileSync(f, 'utf8').trim();
      } catch {
        return '';
      }
    },
    lista = c => {
      try {
        return fs.readdirSync(c).map(n => path.join(c, n));
      } catch {
        return [];
      }
    },
    v = num(d.vendorId),
    p = num(d.productId);
  let l;
  if (tipo === 'serial') l = [path.join(raiz, 'dev', path.basename(String(d.portName || '')))];
  else if (v === null) return '';
  else if (tipo === 'usb')
    l = lista(path.join(raiz, 'sys/bus/usb/devices'))
      .filter(c => lee(c + '/idVendor') === hex(v) && lee(c + '/idProduct') === hex(p))
      .filter(c => !d.serialNumber || lee(c + '/serial') === d.serialNumber)
      .map(c => path.join(raiz, 'dev/bus/usb', ...['busnum', 'devnum'].map(n => lee(`${c}/${n}`).padStart(3, '0'))));
  else
    l = lista(path.join(raiz, 'sys/class/hidraw'))
      .filter(c => {
        const m = /^HID_ID=\w+:(\w+):(\w+)$/m.exec(lee(c + '/device/uevent'));
        return m && parseInt(m[1], 16) === v && parseInt(m[2], 16) === p;
      })
      .map(c => path.join(raiz, 'dev', path.basename(c)));
  const puede = f => {
    try {
      fs.accessSync(f, fs.constants.R_OK | fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  };
  l = l.filter(f => fs.existsSync(f));
  return l.length && !l.some(puede) ? l[0] : '';
}

const guardados = () => (D.datos().aparatos ||= []),
  /// Lo elegido en cada sesión sin guardarlo: lo de incógnito y lo de las webs de la lista privada.
  deEstaVez = new WeakMap();
const permitido = (ses, privada, o, f) =>
  [...(privada ? [] : guardados()), ...(deEstaVez.get(ses) || [])].some(x => x.o === o && mismo(x, f));
function recuerda(ses, privada, o, tipo, d) {
  const f = ficha(tipo, d);
  // Sin número de serie, el motor lo recuerda él mismo hasta que se desenchufe.
  if (!f.serie || permitido(ses, privada, o, f)) return;
  const x = { o, ...f, nombre: nombre(tipo, d) };
  if (privada || D.reservada(o)) return void deEstaVez.set(ses, [...(deEstaVez.get(ses) || []), x]);
  D.datos().aparatos = [...guardados(), x].slice(-200);
  D.guardar();
}
function olvida(ses, o, tipo, d) {
  const f = ficha(tipo, d),
    deja = l => l.filter(x => x.o !== o || !mismo(x, f));
  deEstaVez.set(ses, deja(deEstaVez.get(ses) || []));
  D.datos().aparatos = deja(guardados());
  D.guardar();
}
/// Desde Ajustes: por su sitio en la lista, comprobando que sigue siendo ese.
function quita(x) {
  D.datos().aparatos = guardados().filter(y => !(y.o === x?.o && mismo(y, x)));
  D.guardar();
}

const abiertas = new Set(),
  /// La web que lo ha pedido puede ir en un marco, y el aviso de un puerto serie no lo dice: se apunta al comprobar el permiso.
  quien = new WeakMap();
const apuntaQuien = (wc, tipo, o) => {
  if (wc && TIPOS.includes(tipo)) quien.set(wc, { ...quien.get(wc), [tipo]: D.origen(o) });
};
const paraVer = ({ tipo, todos }) =>
  [...todos.values()]
    .filter(d => idDe(tipo, d) && !prohibido(tipo, d))
    .map(d => ({ id: idDe(tipo, d), nombre: nombre(tipo, d), detalle: detalle(tipo, d) }));
/// Enseña la lista y contesta siempre, también si se cancela, se cambia de página o se cierra la pestaña.
async function elige({ ses, privada, tipo, lista, wc, marco, sigue }) {
  let id = '';
  const y = wc && !wc.isDestroyed() && deWC.get(wc),
    o = D.origen(marco?.url || '') || quien.get(wc)?.[tipo] || D.origen(wc?.getURL?.() || '');
  const x = { ses, tipo, wc, todos: new Map(lista.map(d => [idDe(tipo, d), d])) };
  try {
    if (!y?.p || !o || y.v.tor) return;
    x.datos = { tipo, origen: D.huesped(o), lista: paraVer(x) };
    abiertas.add(x);
    const r = await y.v.pide(y.p, 'aparato', x.datos),
      d = x.todos.get(String(r ?? ''));
    if (!d || prohibido(tipo, d)) return;
    id = idDe(tipo, d);
    recuerda(ses, privada, o, tipo, d);
    const f = process.platform === 'linux' && sinAcceso(tipo, d);
    if (f) {
      const { v } = deWC.get(wc) || {};
      v?.avisa(t('aparatos.linuxNoDeja', { aparato: path.basename(f) }), {
        texto: t('aparatos.comoArreglarlo'),
        hacer: () => v.nueva(AYUDA),
      });
    }
  } catch (e) {
    console.error('Aparatos:', e.message);
    id = '';
  } finally {
    abiertas.delete(x);
    id || tipo === 'serial' ? sigue(id) : sigue();
  }
}
/// Se ha enchufado o desenchufado algo con la lista abierta.
function cambia(ses, tipo, d, si) {
  for (const x of abiertas) {
    if (x.ses !== ses || x.tipo !== tipo) continue;
    si ? x.todos.set(idDe(tipo, d), d) : x.todos.delete(idDe(tipo, d));
    x.datos.lista = paraVer(x);
    deWC.get(x.wc)?.v.muestra();
  }
}
/// `null`: no es cosa de aquí. Con Tor no se llega a preguntar. Que sí solo deja llegar a la lista: sin elegir uno, la web no tiene ninguno.
function deja(wc, tipo, o) {
  if (!TIPOS.includes(tipo)) return null;
  apuntaQuien(wc, tipo, o);
  return !!D.origen(o) && !!deWC.get(wc)?.p && D.datos().permisos[`${D.origen(o)}|${tipo}`] !== false;
}
function prepara(ses, { privada, tor }) {
  const deMarco = f => (f ? webContents.fromFrame(f) : null);
  ses.setDevicePermissionHandler?.(({ deviceType: tipo, origin, device }) => {
    const o = D.origen(origin);
    return !tor && !!o && !prohibido(tipo, device) && permitido(ses, privada, o, ficha(tipo, device));
  });
  for (const tipo of ['usb', 'hid'])
    ses.on(`select-${tipo}-device`, (e, d, sigue) => {
      e.preventDefault();
      elige({ ses, privada, tipo, lista: d.deviceList || [], wc: deMarco(d.frame), marco: d.frame, sigue });
    });
  ses.on('select-serial-port', (e, lista, wc, sigue) => {
    e.preventDefault();
    elige({ ses, privada, tipo: 'serial', lista, wc, sigue });
  });
  ses.on('hid-device-added', (_, d) => cambia(ses, 'hid', d.device, true));
  ses.on('hid-device-removed', (_, d) => cambia(ses, 'hid', d.device, false));
  ses.on('usb-device-added', (_, d) => cambia(ses, 'usb', d, true));
  ses.on('usb-device-removed', (_, d) => cambia(ses, 'usb', d, false));
  ses.on('serial-port-added', (_, d) => cambia(ses, 'serial', d, true));
  ses.on('serial-port-removed', (_, d) => cambia(ses, 'serial', d, false));
  // La propia web lo suelta.
  for (const [n, tipo, k] of [
    ['hid-device-revoked', 'hid', 'device'],
    ['usb-device-revoked', 'usb', 'device'],
    ['serial-port-revoked', 'serial', 'port'],
  ])
    ses.on(n, (_, d) => olvida(ses, D.origen(d.origin || d.frame?.url || ''), tipo, d[k]));
}
/// Al borrar los permisos.
function olvidaTodo() {
  D.datos().aparatos = [];
  deEstaVez.delete(session.defaultSession);
}
module.exports = { prepara, deja, olvidaTodo, prohibido, sinAcceso, permitido, recuerda, quita, ficha };
