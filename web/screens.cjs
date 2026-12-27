// Lo que hace las capturas, dentro de Electron. Se lanza con «npm run web:screens».
const { app, nativeTheme, BrowserWindow } = require('electron'),
  fs = require('fs'),
  path = require('path');
require('../tests/e2e/launch.js');
const SALIDA = path.join(__dirname, 'img'),
  dor = ms => new Promise(s => setTimeout(s, ms));
setTimeout(() => app.exit(2), 90e3);
// Que se siga pintando aunque haya otra ventana delante.
for (const s of ['disable-backgrounding-occluded-windows', 'disable-renderer-backgrounding'])
  app.commandLine.appendSwitch(s);

const icono = (fondo, trazo) =>
  'data:image/svg+xml;base64,' +
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="${fondo}"/><path d="${trazo}" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ).toString('base64');
const WEBS = {
  rutas: ['Rutas de montaña para el fin de semana', icono('#2f9e6b', 'M4 18l5-9 4 6 2-3 5 6z')],
  huerto: ['El huerto en casa: qué plantar en invierno', icono('#7ba428', 'M12 20v-9M12 11c0-4 3-6 7-6 0 4-3 6-7 6')],
  recetas: ['Recetas de cuchara', icono('#e08a1a', 'M5 11h14a7 7 0 0 1-14 0M9 4v3M14 4v3')],
  tiempo: ['El tiempo: siete días', icono('#1a8fe0', 'M7 17h10a4 4 0 0 0 0-8 5 5 0 0 0-10 1 3.500 3.500 0 0 0 0 7')],
  noticias: ['El Corral, noticias de hoy', icono('#d9482b', 'M6 7h12M6 12h12M6 17h7')],
  musica: ['Música para concentrarse', icono('#8b5cf6', 'M9 17V6l9-2v11')],
  biblioteca: [
    'Biblioteca abierta',
    icono('#0f766e', 'M12 7v12M12 7c-2-2-5-2-7-1v12c2-1 5-1 7 1 2-2 5-2 7-1V6c-2-1-5-1-7 1'),
  ],
  codigo: ['Guía de Rust desde cero', icono('#334155', 'M9 8l-4 4 4 4M15 8l4 4-4 4')],
  terminal: ['Trucos para la terminal', icono('#111827', 'M6 8l4 4-4 4M12 16h6')],
  mapas: ['Mapas libres', icono('#0ea5a4', 'M12 20s6-6 6-10a6 6 0 0 0-12 0c0 4 6 10 6 10zM12 10v.1')],
  viajes: ['Trenes nocturnos por Europa', icono('#db2777', 'M7 4h10v12H7zM7 11h10M9 20l2-4M15 20l-2-4')],
  fotos: ['Fotografía analógica', icono('#475569', 'M4 8h4l1-2h6l1 2h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6')],
};
const u = n => `https://${n}.test/`;
app.whenReady().then(async () => {
  await dor(1800);
  const { D, C, V } = R,
    T = process.mainModule.require(process.env.APP + '/network/tor.js');
  // La ventana con Tor se enseña conectada, sin llegar a conectarse.
  Object.assign(T, { listo: async () => {}, aplica: async () => {}, texto: () => 'listo' });
  for (const [n, [, i]] of Object.entries(WEBS)) V.ponIcono(u(n), i);
  const visita = (n, veces = 1) => {
    D.visita(u(n), WEBS[n][0]);
    D.datos().historial.at(-1).n = veces;
  };
  Object.entries({
    viajes: 2,
    fotos: 3,
    mapas: 9,
    terminal: 4,
    biblioteca: 14,
    musica: 21,
    codigo: 26,
    recetas: 7,
    tiempo: 34,
    huerto: 11,
    rutas: 17,
    noticias: 42,
  }).forEach(x => visita(...x));
  const en = (c, ...l) => l.forEach(n => C.pon({ url: u(n), titulo: WEBS[n][0], a: c }));
  en('marcadores', 'noticias', 'tiempo', 'biblioteca', 'mapas', 'musica');
  en(C.crea({ nombre: 'Aprender', icono: 'codigo' }), 'codigo', 'terminal', 'fotos');
  en(C.crea({ nombre: 'Fin de semana', icono: 'corazon' }), 'rutas', 'viajes', 'recetas', 'huerto');

  const taller = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await taller.loadURL('data:text/html,<canvas></canvas>');
  /// Junta la barra, la página y el panel como se ven, y lo guarda en WebP. `corte`: solo ese trozo, en puntos.
  const foto = async (v, nombre, { corte, ancho = 1800, calidad = 0.86, solo } = {}) => {
    const [w, h] = v.w.getContentSize(),
      z = v.actual.vista.getBounds(),
      capas = [
        [v.w.webContents, { x: 0, y: 0, width: w, height: h }],
        [v.actual.vista.webContents, z],
      ];
    // `solo`: el panel sin nada detrás, con el fondo transparente.
    if (solo) capas.length = 0;
    if (v.panel.getVisible()) capas.push([v.panel.webContents, v.panel.getBounds()]);
    const l = [];
    for (const [wc, b] of capas) {
      // Alguna vez no contesta: se vuelve a pedir.
      let im;
      for (let i = 0; i < 6 && !im; i++)
        im = await Promise.race([wc.capturePage(undefined, { stayHidden: true, stayAwake: true }), dor(2500)]);
      l.push([im.toDataURL(), b]);
    }
    const d = await taller.webContents.executeJavaScript(
      `(async (l, c, ancho, q) => { const k = document.querySelector('canvas'), e = Math.min(2, ancho / c.width); k.width = Math.round(c.width * e); k.height = Math.round(c.height * e);
        const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; for (const [s, b] of l) { const i = new Image(); i.src = s; await i.decode(); x.drawImage(i, (b.x - c.x) * e, (b.y - c.y) * e, b.width * e, b.height * e); }
        return k.toDataURL('image/webp', q) })(${JSON.stringify(l)}, ${JSON.stringify(corte || { x: 0, y: 0, width: w, height: h })}, ${ancho}, ${calidad})`,
    );
    const f = path.join(SALIDA, nombre + '.webp');
    fs.writeFileSync(f, Buffer.from(d.split(',')[1], 'base64'));
    console.log('·', nombre, Math.round(fs.statSync(f).size / 1024) + ' kB');
  };
  // Los botones de la ventana, los que pinta Ruster en Linux: los de Mac son del sistema y no salen en la captura.
  const viste = async v => {
    v.w.setContentSize(1280, 800);
    await v.w.webContents.executeJavaScript(
      "document.body.classList.remove('darwin','win32','lejos');document.body.classList.add('linux')",
    );
  };
  const v = [...V.ventanas][0];
  // Sin foco los botones salen grises, y aquí se hacen con la ventana detrás de otras.
  v.w.isFocused = () => true;
  // El panel se cierra al perder el foco, y mientras se hacen las capturas puede haber otra ventana delante.
  const cierra = v.cierraPanel.bind(v);
  v.cierraPanel = () => {};
  const ve = async (v, url) => {
    v.carga(v.actual, url);
    await dor(1100);
  };
  for (const tema of ['claro', 'oscuro']) {
    nativeTheme.themeSource = tema === 'claro' ? 'light' : 'dark';
    C.ponVista({ fondo: tema === 'claro' ? 'atardecer' : 'oceano' });
    await viste(v);
    await ve(v, 'ruster://ajustes/');
    // La portada lleva la página de inicio tradicional. El degradado se le pone aquí: en Ruster, el fondo es liso.
    D.datos().tipoInicio = 'tradicional';
    await ve(v, 'ruster://inicio/');
    await v.actual.vista.webContents.insertCSS(
      `body{background:${tema === 'claro' ? 'linear-gradient(165deg,#cfe6ff,#fff1dc 52%,#ffcfae)' : 'linear-gradient(165deg,#101538,#2a2c6b 55%,#5a3f80)'}!important}` +
        `input{background:${tema === 'claro' ? '#ffffffd9' : '#0c103080'}!important}nav b.i{background:${tema === 'claro' ? '#ffffffb3' : '#ffffff1f'}!important}h1 small{visibility:hidden}`,
    );
    await dor(400);
    await foto(v, 'inicio-' + tema);
    D.datos().tipoInicio = 'avanzada';

    await ve(v, 'ruster://inicio/');

    const b = (id, tipo, nombre, texto, estado, lleva = null) => ({
      id,
      tipo,
      nombre,
      texto,
      estado,
      lleva,
      pausa: estado === 'progressing',
    });
    v.abre('descargas', {
      tanda: { hechas: 3, total: 6, mal: 0, lleva: 0.58 },
      lista: [
        b(1, 'video', 'Amanecer en la sierra.mp4', '1080p · 184 de 260 MB · 12 s', 'progressing', 0.71),
        b(2, 'torrent', 'debian-13-amd64-netinst.iso', '412 de 780 MB · 31 pares', 'progressing', 0.53),
        b(3, 'musica', 'Canto del gallo.mp3', '320 kbps · 7,9 MB', 'completed'),
        b(4, 'archivo', 'Mapa de rutas.pdf', '4,2 MB', 'completed'),
      ],
    });
    await dor(500);
    await foto(v, 'descargas-' + tema, { corte: v.panel.getBounds(), ancho: 1140, calidad: 0.9, solo: true });
    cierra();
  }
  // La VPN, encendida sin llegar a conectarse: el botón de la barra en verde y la lista de países.
  const X = process.mainModule.require(process.env.APP + '/network/vpn.js');
  X.ficha = () => ({ pais: 'nl', nombre: 'Países Bajos', propia: false, estado: 'listo' });
  const paises = l => l.map(([pais, ms]) => ({ pais, ms, fallos: 0 }));
  Object.assign(D.datos(), {
    vpnFavoritos: ['nl', 'de'],
    paises: {
      cuando: new Date(2026, 11, 27, 12).getTime(),
      probados: 20,
      lista: paises([
        ...[
          ['nl', 610],
          ['de', 640],
          ['ch', 720],
          ['fr', 780],
        ],
        ...[
          ['se', 850],
          ['at', 910],
          ['us', 1240],
          ['ca', 1310],
        ],
      ]),
    },
  });
  for (const tema of ['claro', 'oscuro']) {
    nativeTheme.themeSource = tema === 'claro' ? 'light' : 'dark';
    await ve(v, 'ruster://ajustes/#seguridad');
    v.pinta();
    await dor(700);
    await foto(v, 'vpn-' + tema, { corte: { x: 0, y: 0, width: 1280, height: 620 }, ancho: 1600 });
  }
  X.ficha = () => null;
  nativeTheme.themeSource = 'light';
  V.conTor();
  await dor(1500);
  const t = [...V.ventanas].at(-1);
  t.w.isFocused = () => true;
  await viste(t);
  t.pinta();
  await dor(500);
  await foto(t, 'tor', { corte: { x: 0, y: 0, width: 1280, height: 520 }, ancho: 1600 });
  if (R.caidas.length) console.log(R.caidas);
  app.exit(0);
});
