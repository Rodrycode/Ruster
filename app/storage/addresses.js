'use strict';
// Las fichas con los datos de contacto (casa, trabajo…), cifradas enteras con el llavero, como las contraseñas. Sin llavero no se guardan.
const { safeStorage } = require('electron'),
  { randomUUID } = require('crypto'),
  fs = require('fs'),
  path = require('path');
const D = require('./data'),
  { t } = require('../i18n');
/// Lo que lleva una ficha, en el orden en que se enseña.
const CAMPOS = [
  ['nombre', t('datos.campo.nombre')],
  ['apellidos', t('datos.campo.apellidos')],
  ['empresa', t('datos.campo.empresa')],
  ['nif', t('datos.campo.nif')],
  ['correo', t('datos.campo.correo')],
  ['telefono', t('datos.campo.telefono')],
  ['direccion', t('datos.campo.direccion')],
  ['direccion2', t('datos.campo.direccion2')],
  ['cp', t('datos.campo.cp')],
  ['ciudad', t('datos.campo.ciudad')],
  ['provincia', t('datos.campo.provincia')],
  ['pais', t('datos.campo.pais')],
];
const posible = () => D.claves.posible(),
  archivo = () => path.join(D.carpeta(), 'direcciones.json');
let l = null;
function lista() {
  if (l) return l;
  if (!posible()) return [];
  let texto;
  try {
    texto = fs.readFileSync(archivo(), 'utf8');
  } catch {
    return (l = []);
  }
  try {
    const x = JSON.parse(safeStorage.decryptString(Buffer.from(JSON.parse(texto).cifrado, 'base64')));
    if (!Array.isArray(x)) throw Error('no es una lista');
    return (l = x);
  } catch (e) {
    // Con otro llavero no se puede leer. Se aparta en vez de pisarlo: puede volver el de antes.
    console.error('Datos de contacto:', e.message);
    try {
      fs.renameSync(archivo(), archivo() + '.roto');
    } catch {}
    return (l = []);
  }
}
const guarda = () =>
  D.escribir(archivo(), JSON.stringify({ cifrado: safeStorage.encryptString(JSON.stringify(l)).toString('base64') }));
/// Solo lo conocido, en una línea y de un tamaño razonable.
function limpia(x) {
  const f = {};
  for (const [k] of CAMPOS) {
    const v = String(x?.[k] ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 200);
    if (v) f[k] = v;
  }
  if (f.pais && !/^[A-Z]{2}$/.test(f.pais)) delete f.pais;
  return f;
}
/// Añade una ficha o cambia la que tenga ese `id`. Devuelve qué está mal, o nada.
function pon(x) {
  if (!posible()) return t('datos.noHayLlavero');
  const f = limpia(x);
  if (!Object.keys(f).some(k => k !== 'pais')) return t('datos.vacia');
  const de = lista().find(y => y.id === x.id),
    etiqueta = String(x.etiqueta || '')
      .trim()
      .slice(0, 40),
    nueva = {
      id: de?.id || randomUUID(),
      etiqueta: etiqueta || de?.etiqueta || (l.length ? t('datos.otra') : t('datos.casa')),
      ...f,
    };
  l = de ? l.map(y => (y === de ? nueva : y)) : [...l, nueva];
  guarda();
  return '';
}
function quita(id) {
  l = lista().filter(x => x.id !== id);
  guarda();
}
const entero = f => [f.nombre, f.apellidos].filter(Boolean).join(' '),
  llano = x =>
    String(x || '')
      .normalize('NFD')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toLowerCase();
/// Lo que va en cada campo de los que ha reconocido inject/address-fields.js. Lo que no se sabe, no sale.
function para(f, campos) {
  const hay = k => campos.includes(k),
    // Con dos apellidos se sabe cuál es cada uno; con más («de la Fuente»), no.
    dos = (f.apellidos || '').split(' '),
    tel = f.telefono || '',
    prefijo = /^(\+\d{1,3})[\s.-]/.exec(tel)?.[1] || (/^\+34/.test(tel) ? '+34' : ''),
    todo = {
      completo: entero(f),
      nombre: hay('apellidos') || hay('apellido1') ? f.nombre : entero(f),
      apellidos: f.apellidos,
      apellido1: dos.length === 2 && hay('apellido2') ? dos[0] : f.apellidos,
      apellido2: dos.length === 2 ? dos[1] : '',
      empresa: f.empresa,
      nif: f.nif,
      correo: f.correo,
      telefono: tel,
      'telefono-prefijo': prefijo,
      'telefono-local': prefijo ? tel.slice(prefijo.length).replace(/^[\s.-]+/, '') : tel,
      direccion: hay('direccion2') ? f.direccion : [f.direccion, f.direccion2].filter(Boolean).join(', '),
      direccion2: f.direccion2,
      'direccion-lineas': [f.direccion, f.direccion2].filter(Boolean).join('\n'),
      cp: f.cp,
      ciudad: f.ciudad,
      provincia: f.provincia,
      pais: f.pais,
    },
    r = {};
  for (const k of campos) if (todo[k]) r[k] = todo[k];
  return r;
}
/// Cómo se le cuenta al usuario qué se va a rellenar.
const NOMBRES = {
  completo: t('datos.que.nombre'),
  nombre: t('datos.que.nombre'),
  apellidos: t('datos.que.apellidos'),
  apellido1: t('datos.que.apellidos'),
  apellido2: t('datos.que.apellidos'),
  empresa: t('datos.que.empresa'),
  nif: t('datos.que.nif'),
  correo: t('datos.que.correo'),
  telefono: t('datos.que.telefono'),
  'telefono-prefijo': t('datos.que.telefono'),
  'telefono-local': t('datos.que.telefono'),
  direccion: t('datos.que.direccion'),
  direccion2: t('datos.que.direccion'),
  'direccion-lineas': t('datos.que.direccion'),
  cp: t('datos.que.cp'),
  ciudad: t('datos.que.ciudad'),
  provincia: t('datos.que.provincia'),
  pais: t('datos.que.pais'),
};
const queRellena = campos =>
  [
    ...new Set(
      Object.keys(NOMBRES)
        .filter(k => campos.includes(k))
        .map(k => NOMBRES[k]),
    ),
  ].join(', ');
const resumen = f =>
  [entero(f) || f.empresa, f.direccion || f.correo || f.telefono, f.ciudad].filter(Boolean).join(' · ');
/// De los campos de un formulario enviado, una ficha. `null` si no llega para guardarla.
function deFormulario(x) {
  const v = k => (typeof x?.[k] === 'string' ? x[k] : ''),
    lineas = v('direccion-lineas').split(/\r?\n/),
    f = limpia({
      nombre: v('completo') || v('nombre'),
      apellidos: v('apellidos') || [v('apellido1'), v('apellido2')].filter(Boolean).join(' '),
      empresa: v('empresa'),
      nif: v('nif'),
      correo: v('correo'),
      telefono: v('telefono') || [v('telefono-prefijo'), v('telefono-local')].filter(Boolean).join(' '),
      direccion: v('direccion') || lineas[0],
      direccion2: v('direccion2') || lineas.slice(1).join(' '),
      cp: v('cp'),
      ciudad: v('ciudad'),
      provincia: v('provincia'),
      pais: v('pais'),
    });
  return Object.keys(f).length >= 3 && f.nombre && (f.direccion || f.telefono) ? f : null;
}
/// ¿Aporta algo? Da `null` si ya está, o la ficha que se guardaría: una nueva, o la de esa misma dirección con lo que le falte.
function novedad(f) {
  const junta = y => llano([entero(y), y.direccion, y.direccion2].join('')),
    igual = (y, k) =>
      ['nombre', 'apellidos'].includes(k)
        ? llano(entero(y)) === llano(entero(f))
        : ['direccion', 'direccion2'].includes(k)
          ? llano((y.direccion || '') + (y.direccion2 || '')) === llano((f.direccion || '') + (f.direccion2 || ''))
          : k === 'telefono'
            ? llano(y[k]).slice(-9) === llano(f[k]).slice(-9)
            : llano(y[k]) === llano(f[k]);
  if (lista().some(y => Object.keys(f).every(k => igual(y, k)))) return null;
  const de = f.direccion && lista().find(y => junta(y) === junta(f));
  if (!de) return f;
  // El nombre y la dirección ya están bien repartidos en la que hay.
  const { nombre, apellidos, direccion, direccion2, ...resto } = f;
  return { ...de, ...resto };
}
/// Solo para las pruebas.
const deCero = () => (l = null);
module.exports = {
  CAMPOS,
  posible,
  lista,
  pon,
  quita,
  para,
  queRellena,
  resumen,
  deFormulario,
  novedad,
  archivo,
  deCero,
};
