'use strict';
// El menú de arriba en Mac y lo que sale con el botón derecho en el icono de Ruster.
const { app, Menu } = require('electron');
const P = require('../profiles/profiles'),
  V = require('./window'),
  { abre, enfocada } = require('./open'),
  { t } = require('../i18n');
const { Ventana, privada } = V;
const MAC = process.platform === 'darwin';
/// Los modos, también al pulsar con el botón derecho en el icono: en Linux van en el lanzador, y en Windows y Mac se ponen aquí.
function atajosDelSistema() {
  if (MAC)
    app.dock?.setMenu(
      Menu.buildFromTemplate([
        { label: t('menu.nuevaVentana'), click: () => new Ventana().nueva() },
        { label: t('menu.nuevaIncognito'), click: () => privada() },
        { label: t('menu.nuevaTor'), click: () => V.conTor() },
      ]),
    );
  if (process.platform === 'win32' && app.isPackaged)
    app.setUserTasks(
      [
        ['', t('menu.nuevaVentana')],
        ['--incognito', t('menu.nuevaIncognito')],
        ['--tor', t('menu.nuevaTor')],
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
              { label: t('menu.acercaDe'), role: 'about' },
              { type: 'separator' },
              {
                label: t('menu.ajustesMas'),
                accelerator: 'Cmd+,',
                registerAccelerator: false,
                click: () => abre([]).abreInterna('ruster://ajustes/'),
              },
              { type: 'separator' },
              { label: t('comun.ocultar'), role: 'hide' },
              { label: t('menu.ocultarOtros'), role: 'hideOthers' },
              { type: 'separator' },
              { label: t('menu.salir'), role: 'quit' },
            ],
          },
          {
            label: t('menu.archivo'),
            submenu: [
              {
                label: t('comun.nuevaPestana'),
                accelerator: 'Cmd+T',
                registerAccelerator: false,
                click: () => {
                  const v = enfocada();
                  v ? v.nueva() : abre([]);
                },
              },
              {
                label: t('menu.nuevaVentana'),
                accelerator: 'Cmd+N',
                registerAccelerator: !1,
                click: () => new Ventana().nueva(),
              },
              {
                label: t('menu.nuevaPrivada'),
                accelerator: 'Cmd+Shift+N',
                registerAccelerator: false,
                click: () => privada(),
              },
            ],
          },
          {
            label: t('menu.edicion'),
            submenu: [
              { label: t('comun.deshacer'), role: 'undo' },
              { label: t('menu.rehacer'), role: 'redo' },
              { type: 'separator' },
              { label: t('comun.cortar'), role: 'cut' },
              { label: t('comun.copiar'), role: 'copy' },
              { label: t('comun.pegar'), role: 'paste' },
              { label: t('menu.seleccionarTodo'), role: 'selectAll' },
            ],
          },
          { label: t('menu.ventana'), role: 'windowMenu' },
        ])
      : null,
  );
}
module.exports = { atajosDelSistema, menuDeMac };
