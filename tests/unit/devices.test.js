'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  { carpeta, app } = require('./fake-electron'),
  D = app('storage/data.js');
// La ventana entera no hace falta: de ella solo se usa a quién pertenece cada vista.
const V = path.join(__dirname, '../../app/windows/window.js');
require.cache[V] = { id: V, filename: V, loaded: true, exports: { deWC: new Map() } };
const A = app('windows/devices.js');

const usb = (...clases) => ({
  vendorId: 0x2341,
  productId: 0x43,
  serialNumber: 'A1',
  configurations: [{ interfaces: clases.map(interfaceClass => ({ alternates: [{ interfaceClass }] })) }],
});
test('ni llaves de seguridad ni teclados', () => {
  const hid = (...c) => ({ vendorId: 1, productId: 2, collections: c });
  assert.ok(A.prohibido('hid', hid({ usagePage: 0xf1d0, usage: 1 })), 'llave FIDO');
  assert.ok(A.prohibido('hid', hid({ usagePage: 1, usage: 6 })), 'teclado');
  assert.ok(A.prohibido('hid', hid({ usagePage: 0xff00, usage: 1, children: [{ usagePage: 1, usage: 7 }] })), 'dentro');
  assert.ok(A.prohibido('hid', { vendorId: 0x1050, productId: 0x407, collections: [] }), 'YubiKey');
  assert.ok(!A.prohibido('hid', hid({ usagePage: 1, usage: 5 })), 'un mando sí');
  assert.ok(!A.prohibido('hid', hid({ usagePage: 0xff60, usage: 0x61 })), 'la configuración de un teclado sí');
  assert.ok(A.prohibido('usb', usb(3)), 'USB que solo es HID');
  assert.ok(A.prohibido('usb', usb(3, 11)), 'HID y tarjeta');
  assert.ok(!A.prohibido('usb', usb(2, 10)), 'Arduino');
  assert.ok(!A.prohibido('usb', usb(3, 255)));
  assert.ok(!A.prohibido('serial', { portName: '/dev/ttyUSB0' }));
});
test('el permiso es de una web y un aparato', () => {
  const ses = {},
    o = 'https://a.test',
    a = usb(255),
    f = x => A.ficha('usb', x);
  A.recuerda(ses, false, o, 'usb', a);
  assert.ok(A.permitido(ses, false, o, f(a)));
  assert.ok(!A.permitido(ses, false, 'https://b.test', f(a)), 'otra web');
  assert.ok(!A.permitido(ses, false, o, f({ ...a, serialNumber: 'A2' })), 'otro igual');
  assert.ok(!A.permitido(ses, false, o, A.ficha('hid', a)), 'por otra vía');
  assert.ok(!A.permitido({}, true, o, f(a)), 'de incógnito no vale lo guardado');
  A.quita({ o, ...f(a) });
  assert.ok(!A.permitido(ses, false, o, f(a)));
});
test('sin número de serie no se guarda, y de incógnito tampoco', () => {
  const ses = {},
    o = 'https://a.test';
  D.datos().aparatos = [];
  A.recuerda(ses, false, o, 'usb', { ...usb(255), serialNumber: '' });
  assert.equal(D.datos().aparatos.length, 0);
  A.recuerda(ses, true, o, 'usb', usb(255));
  assert.equal(D.datos().aparatos.length, 0);
  assert.ok(A.permitido(ses, true, o, A.ficha('usb', usb(255))), 'pero vale mientras siga abierta');
});
test('los puertos serie traen los números como texto', () => {
  assert.deepEqual(A.ficha('serial', { vendorId: '9025', productId: '67', serialNumber: 'x' }), {
    tipo: 'serial',
    v: 9025,
    p: 67,
    serie: 'x',
  });
});
test(
  'en Linux se sabe qué aparato no se puede abrir',
  { skip: process.platform !== 'linux' || !process.getuid?.() },
  () => {
    const r = path.join(carpeta, 'raiz'),
      pon = (f, t, mode = 0o600) => {
        fs.mkdirSync(path.dirname(path.join(r, f)), { recursive: true });
        fs.writeFileSync(path.join(r, f), t, { mode });
      };
    pon('sys/bus/usb/devices/1-2/idVendor', '2341\n');
    pon('sys/bus/usb/devices/1-2/idProduct', '0043\n');
    pon('sys/bus/usb/devices/1-2/serial', 'A1\n');
    pon('sys/bus/usb/devices/1-2/busnum', '1\n');
    pon('sys/bus/usb/devices/1-2/devnum', '7\n');
    pon('dev/bus/usb/001/007', '', 0o400);
    assert.equal(A.sinAcceso('usb', usb(255), r), path.join(r, 'dev/bus/usb/001/007'));
    fs.chmodSync(path.join(r, 'dev/bus/usb/001/007'), 0o600);
    assert.equal(A.sinAcceso('usb', usb(255), r), '');
    pon('sys/class/hidraw/hidraw3/device/uevent', 'DRIVER=x\nHID_ID=0003:00002341:00000043\n');
    pon('dev/hidraw3', '', 0o000);
    assert.equal(A.sinAcceso('hid', usb(), r), path.join(r, 'dev/hidraw3'));
    pon('dev/ttyUSB0', '', 0o000);
    assert.equal(A.sinAcceso('serial', { portName: '/dev/ttyUSB0' }, r), path.join(r, 'dev/ttyUSB0'));
    assert.equal(A.sinAcceso('serial', { portName: 'COM3' }, r), '');
  },
);
