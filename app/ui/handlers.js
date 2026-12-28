'use strict';
// Las órdenes de la barra, del panel y del aviso de web rota.
const { ipcMain, nativeImage } = require('electron');
const B = require('../downloads/media-download'),
  D = require('../storage/data'),
  E = require('../shield/shield'),
  F = require('../storage/suggestions'),
  R = require('../windows/fill'),
  W = require('../windows/floating-video'),
  J = require('../reading/reader'),
  TV = require('../windows/tv'),
  I = require('../language/translate'),
  K = require('../storage/clipboard'),
  Q = require('../storage/clear-data'),
  G = require('../downloads/downloads'),
  N = require('../updates/updates'),
  X = require('../shield/broken-site'),
  Z = require('../extensions/extensions'),
  { INICIO, Ventana, iconoDe, ventanas } = require('../windows/window'),
  { abreCarpeta } = require('../downloads/folders'),
  { t } = require('../i18n'),
  { avanzada, bajaElegidos } = require('../downloads/media-picker'),
  { reinicia } = require('../updates/handlers'),
  { dominio } = require('../storage/domain'),
  { ponDefecto } = require('../windows/default-browser');
/// Pinta las sugerencias y se las da a la barra, para recorrerlas con las flechas. Los iconos, solo los que ya haya:
/// pedirlos avisaría a esas webs de lo que se está escribiendo. `sigue`: se ha quitado una y hay que volver a la barra.
function sugiere(v, x, sigue) {
  const t = String(x.t),
    manda = d => v.w.webContents.send('panel', { t, filas: [], completa: '', sigue, ...d });
  const r = F.sugiere(t, !!x.c, {
      abiertas: v.abiertas().filter(y => !y.actual && y.url !== INICIO && y.url !== 'about:blank'),
      privada: !!v.privada,
      tor: v.tor,
    }),
    lista = r.filas.map(y => (y.tipo === 'web' ? { ...y, icono: iconoDe(y.url) } : y));
  v.escribiendo = x;
  if (lista.length)
    v.abre('sugerencias', {
      texto: t.trim(),
      lista,
      buscador: v.tor ? 'DuckDuckGo' : D.datos().buscador,
      x: x.x,
      w: x.w,
      i: x.i || 0,
    });
  else v.cierraPanel(['sugerencias']);
  manda({ filas: lista, completa: r.completa });
}
ipcMain.on('interfaz', (e, o, x) => {
  const v = [...ventanas].find(v =>
    [v.w, v.panel, v.banda, v.voz?.vista, v.recorte?.vista, v.panelExtension?.cabeza].some(
      y => y?.webContents === e.sender,
    ),
  );
  if (!v || e.senderFrame !== e.sender.mainFrame) return;
  const p = v.pestanas.find(p => p.id === (x?.id ?? x)),
    b = v.enPanel;
  ({
    lista: () => v.pintaYa(),
    'panel-listo': () => v.muestra(),
    'par-parte': () => v.parte(x),
    'par-quita': () => v.separa(v.actual),
    elige: () => v.elige(p),
    cierra: () => p && !p.fijada && v.cierra(p),
    nueva: () => v.nueva(),
    mueve: () => p && v.mueve(p, x.i, x.grupo),
    'grupo-pliega': () => v.pliega(x),
    'grupo-menu': () => v.menuGrupo(x),
    'grupo-cambia': () => v.cambiaGrupo(x),
    suelta: () => {
      if (p && v.pestanas.length > 1) v.lleva(p, new Ventana({ privada: v.privada }));
    },
    'menu-casilla': () => v.menuCasilla(e.sender, x),
    columna: () => v.cambiaColumna(x),
    'menu-pestana': () => p && v.menuPestana(p),
    tele: () => TV.hace(v, x || {}),
    mudo: () => p && v.silencia(p),
    vpn: () => !v.emergente && v.abreInterna('ruster://ajustes/#seguridad'),
    atras: () => v.atras(),
    adelante: () => v.wc?.navigationHistory.goForward(),
    recarga: () => (v.actual?.cargando ? v.wc?.stop() : v.recarga()),
    inicio: () => {
      const i = D.datos().inicio || INICIO;
      v.actual && v.carga(v.actual, i);
    },
    ir: () => v.ir(String(x)),
    escribe: () => sugiere(v, x),
    'relleno-elige': () => R.elige(v, +x),
    'relleno-genera': () => v.abierto?.tipo === 'rellenar' && v.abierto.genera?.(x),
    'relleno-gestiona': () => {
      const que = v.abierto?.datos.que;
      v.cierraPanel(['rellenar']);
      v.abreInterna(que === 'direcciones' ? 'ruster://ajustes/#datos' : 'ruster://claves/');
    },
    'cierra-sugerencias': () => {
      const { escribiendo } = v;
      setTimeout(() => {
        // Si mientras tanto se ha seguido escribiendo, la lista ya es otra.
        if (!(Date.now() < v.sigueHasta) && v.escribiendo === escribiendo) v.cierraPanel(['sugerencias']);
      }, 150);
    },
    'olvida-sugerencia': () => {
      const f = v.abierto?.tipo === 'sugerencias' && v.abierto.datos.lista[x];
      if (!f?.quitar) return;
      // Pulsar en el panel le quita el foco a la barra, y eso cerraría la lista.
      v.sigueHasta = Date.now() + 500;
      F.olvida(f);
      v.w.webContents.focus();
      sugiere(v, { ...v.escribiendo, c: false, i: 0 }, true);
    },
    'elige-sugerencia': () => {
      const f = v.abierto?.tipo === 'sugerencias' && v.abierto.datos.lista[x];
      v.cierraPanel();
      if (f?.tipo === 'pestana') v.salta(f.id);
      else if (f) v.ir(f.va);
    },
    salta: () => v.salta(x),
    escudo: () =>
      v.abierto?.tipo === 'escudo'
        ? v.cierraPanel()
        : v.abre('escudo', {
            host: D.huesped(v.actual?.url || ''),
            si: E.encendido(v.actual?.url || ''),
            quitados: v.actual?.quitados || 0,
            delicada: E.delicada(v.actual?.url || ''),
            vale: !!D.origen(v.actual?.url || ''),
            dominio: dominio(D.huesped(v.actual?.url || '')),
            patrocinados: E.buscador(v.actual?.url || '') ? D.datos().patrocinados === true : null,
            listas: E.estadoListas(),
          }),
    traducir: () => (v.abierto?.tipo === 'traducir' ? v.cierraPanel() : I.ensena(v)),
    'traducir-hace': () => I.hace(v, x),
    'traduccion-sigue': () => I.sigueSeleccion(v),
    'traduccion-copia': () => {
      const t = v.abierto?.tipo === 'traduccion' && v.abierto.datos.sale;
      v.cierraPanel();
      if (t) K.escribe(t);
    },
    'cambia-escudo': () => {
      if (v.actual) {
        E.cambiar(v.actual.url, !!v.privada);
        v.cierraPanel();
        v.recarga();
      }
    },
    /// Lo de la web que se ve, en la sesión de su ventana: también vale en una privada.
    'borra-web': async () => {
      const a = v.actual,
        u = a && D.origen(a.url);
      v.cierraPanel();
      if (!u) return;
      await a.vista?.webContents.executeJavaScript('sessionStorage.clear()').catch(() => {});
      await Q.borraWeb(D.huesped(u), v.ses);
      if (v.actual === a && D.origen(a.url) === u) v.recarga(); // Si mientras tanto se ha ido a otra, no.
      v.avisa(t('datos.borrados'));
    },
    'cambia-patrocinados': () => {
      const d = D.datos();
      d.patrocinados = !d.patrocinados;
      D.guardar();
      v.cierraPanel();
      v.recarga();
    },
    descargas: () => (v.abierto?.tipo === 'descargas' ? v.cierraPanel() : G.ensena(v)),
    /// La imagen la dibuja el panel.
    'imagen-qr': () => {
      const i = nativeImage.createFromDataURL(String(x?.png));
      v.cierraPanel();
      if (i.isEmpty()) return;
      if (x.guarda) return v.guardaQR(i.toPNG());
      K.imagen(i).then(si => v.avisa(si ? t('menu.qrCopiado') : t('captura.noCopiada')));
    },
    'todas-descargas': () => {
      v.cierraPanel();
      v.abreInterna('ruster://descargas/');
    },
    'carpeta-descargas': () => {
      v.cierraPanel();
      abreCarpeta(Ventana.carpetaDescargas(v.privada));
    },
    bajada: () => G.haceCon(v, x.o, x.id),
    lista_enlaces: () => v.abre('lista', { posible: B.posible() }),
    'lista-mira': () => v.alPanel({ mira: G.cuenta(x) }),
    'lista-pega': async () => v.alPanel({ pega: await G.pega() }),
    'lista-baja': () => {
      v.cierraPanel();
      G.bajaLista(v, x);
    },
    'lista-torrent': () => {
      G.eligeTorrent(v);
    },
    'torrent-carpeta': () => {
      G.carpetaTorrent(v);
    },
    'baja-torrent': () => G.bajaTorrent(v, x),
    'rota-recarga': () => X.arregla(v),
    'rota-no': () => X.deja(v),
    'cierra-lateral': () => v.cierraLateral(),
    bajar: () => (v.abierto?.tipo === 'bajar' ? v.cierraPanel() : v.abre('bajar', { titulo: v.actual?.titulo || '' })),
    flotante: () => W.cambia(v.actual),
    lectura: () => J.cambia(v),
    captura: () => b?.tipo === 'captura' && v.haceCaptura(x),
    'captura-copia': () => v.copiaCaptura(),
    'captura-guarda': () => v.guardaCaptura(),
    recorta: () => e.sender === v.recorte?.vista.webContents && v.recorta(x),
    luego: () => v.leeLuego(),
    lecturas: () => v.haceLectura(x || {}),
    voz: () => e.sender === v.voz?.vista.webContents && v.vozDice(x),
    avanzada: () => {
      avanzada(v);
    },
    'baja-elegidos': () => bajaElegidos(v, x),
    'baja-medio': () => {
      const a = v.actual;
      v.cierraPanel();
      if (a && B.posible() && D.origen(a.url)) G.bajaMedio(v, a, { mp3: !!x.mp3, calidad: Math.max(0, x.calidad | 0) });
    },
    guardar: () => v.guardar(),
    'guarda-en': () => v.guardaEn(x),
    claude: () => v.panelClaude(),
    menu: () => v.menuPrincipal(),
    perfiles: () => v.menuPerfiles(),
    extensiones: () => v.listaExtensiones(x),
    'extension-pulsa': () => v.pulsaExtension(String(x.id), x),
    'extension-menu': () => v.menuExtension(String(x)),
    'extension-fija': () => v.fijaExtension(String(x.id), x.si),
    'extension-ordena': () => Z.ordena(String(x.id), x.antes && String(x.antes)),
    'extension-gestiona': () => {
      v.cierraPanel();
      v.abreInterna('ruster://extensiones/');
    },
    'menu-hace': () => v.menuHace(x),
    'menu-favorito': () => v.menuFavorito(String(x)),
    'menu-barra': () => v.menuBarra(),
    'menu-carpeta': () => v.menuCarpeta(x),
    'abre-carpeta': () => v.abreCarpeta(x),
    'abre-resto': () => v.abreResto(x),
    'suelta-marcador': () => v.sueltaEnBarra(x),
    'guarda-marcador': () => v.guardaMarcador(x),
    'quita-estrella': () => v.quitaEstrella(),
    'abre-marcador': () => v.abreMarcador(String(x.url), x.aparte ? 'pestana' : 'aqui'),
    'guarda-carpeta': () => v.guardaCarpeta(x),
    busca: () => {
      if (x.t) v.wc?.findInPage(x.t, { forward: !x.atras, findNext: !x.sigue });
      else {
        v.wc?.stopFindInPage('clearSelection');
        v.alPanel({ encontrado: [0, 0] });
      }
    },
    defecto: () => {
      if (x === 'si') return ponDefecto(v);
      D.datos().defecto = x === 'nunca' ? -1 : Date.now() + 14 * 864e5;
      D.guardar();
      v.cierraPanel();
    },
    cierra_panel: () => {
      if (v.abierto) v.cierraPanel();
      else b?.fin?.(null);
      v.wc?.focus();
    },
    responde: () => {
      if (b?.fin) b.fin(x);
    },
    version: () => {
      v.cierraPanel(['version']);
      if (x === 'reiniciar') return reinicia(v);
      if (x === 'luego') return;
      if (x === 'instalar') N.baja();
      v.abreInterna('ruster://ajustes/#acerca'); // Las novedades y cómo va la descarga.
    },
    boton: () => {
      const h = b?.hacer;
      v.abierto = null;
      v.muestra();
      h?.();
    },
    mide: () => {
      v.medida = { w: Math.ceil(+x.w), h: Math.ceil(+x.h), x: x.x };
      v.colocaPanel();
    },
    minimiza: () => v.w.minimize(),
    agranda: () => (v.w.isMaximized() ? v.w.unmaximize() : v.w.maximize()),
    cierra_ventana: () => v.w.close(),
  })[o]?.();
});
