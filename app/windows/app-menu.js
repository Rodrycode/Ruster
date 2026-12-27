'use strict';
// El menú de arriba en Mac y lo que sale con el botón derecho en el icono de Ruster.
const { app, Menu } = require('electron');
const P = require('../profiles/profiles'),
  V = require('./window'),
  { abre, enfocada } = require('./open');
const { Ventana, privada } = V;
const MAC = process.platform === 'darwin';
/// Los modos, también al pulsar con el botón derecho en el icono: en Linux van en el lanzador, y en Windows y Mac se ponen aquí.
function atajosDelSistema() {
  if (MAC)
    app.dock?.setMenu(
      Menu.buildFromTemplate([
        { label: 'Nueva ventana', click: () => new Ventana().nueva() },
        { label: 'Nueva ventana de incógnito', click: () => privada() },
        { label: 'Nueva ventana con Tor', click: () => V.conTor() },
      ]),
    );
  if (process.platform === 'win32' && app.isPackaged)
    app.setUserTasks(
      [
        ['', 'Nueva ventana'],
        ['--incognito', 'Nueva ventana de incógnito'],
        ['--tor', 'Nueva ventana con Tor'],
      ].map(([a, title]) => ({
        program: process.execPath,
        arguments: [P.actual() && '--perfil=' + P.actual(), a].filter(Boolean).join(' '),
        iconPath: process.execPath,
        iconIndex: 0,
        title,
        description: title,
      })),
    );
}
/// Solo en Mac. En los demás no hay menú: está todo en los tres puntos.
function menuDeMac() {
  Menu.setApplicationMenu(
    MAC
      ? Menu.buildFromTemplate([
          {
            label: 'Ruster',
            submenu: [
              { label: 'Acerca de Ruster', role: 'about' },
              { type: 'separator' },
              {
                label: 'Ajustes…',
                accelerator: 'Cmd+,',
                registerAccelerator: false,
                click: () => abre([]).abreInterna('ruster://ajustes/'),
              },
              { type: 'separator' },
              { label: 'Ocultar', role: 'hide' },
              { label: 'Ocultar otros', role: 'hideOthers' },
              { type: 'separator' },
              { label: 'Salir', role: 'quit' },
            ],
          },
          {
            label: 'Archivo',
            submenu: [
              {
                label: 'Nueva pestaña',
                accelerator: 'Cmd+T',
                registerAccelerator: false,
                click: () => {
                  const v = enfocada();
                  v ? v.nueva() : abre([]);
                },
              },
              {
                label: 'Nueva ventana',
                accelerator: 'Cmd+N',
                registerAccelerator: !1,
                click: () => new Ventana().nueva(),
              },
              {
                label: 'Nueva ventana privada',
                accelerator: 'Cmd+Shift+N',
                registerAccelerator: false,
                click: () => privada(),
              },
            ],
          },
          {
            label: 'Edición',
            submenu: [
              { label: 'Deshacer', role: 'undo' },
              { label: 'Rehacer', role: 'redo' },
              { type: 'separator' },
              { label: 'Cortar', role: 'cut' },
              { label: 'Copiar', role: 'copy' },
              { label: 'Pegar', role: 'paste' },
              { label: 'Seleccionar todo', role: 'selectAll' },
            ],
          },
          { label: 'Ventana', role: 'windowMenu' },
        ])
      : null,
  );
}
module.exports = { atajosDelSistema, menuDeMac };
