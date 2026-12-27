'use strict';
// Los menús: el de los tres puntos, el de la página, el de la pestaña y el de los marcadores. Y guardar la página.
const { Menu, app, dialog, shell } = require('electron'),
  fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  K = require('../storage/clipboard'),
  P = require('../profiles/profiles'),
  F = require('./floating-video'),
  R = require('./fill'),
  J = require('../reading/reader'),
  PDF = () => require('./pdf'),
  TV = () => require('./tv'),
  I = require('../language/translate'),
  U = require('../language/subtitles'),
  S = require('./shared'),
  Z = require('../extensions/extensions'),
  { limpia } = require('../network/clean-url'),
  { deCasa } = require('../shield/phishing'),
  { t } = require('../i18n');
const { MAC, ventanas } = S;
// Sin traducir: son sus nombres.
const DE_IMAGEN = {
  'Google Lens': 'https://lens.google.com/uploadbyurl?url=',
  Bing: 'https://www.bing.com/images/search?view=detailv2&iss=sbi&form=SBIHMP&sbisrc=UrlPaste&q=imgurl:',
  TinEye: 'https://tineye.com/search?url=',
  Yandex: 'https://yandex.com/images/search?rpt=imageview&url=',
};
const buscable = u => /^https?:/.test(u) && u.length < 2000 && !deCasa(D.huesped(u));
/// Las teclas, como las escribe cada sistema.
const atajo = x =>
  MAC
    ? x
        .split('+')
        .map(k => ({ CmdOrCtrl: '⌘', Cmd: '⌘', Ctrl: '⌃', Alt: '⌥', Shift: '⇧' })[k] || k)
        .sort((a, b) => (('⌃⌥⇧⌘'.indexOf(a) + 5) % 5) - (('⌃⌥⇧⌘'.indexOf(b) + 5) % 5))
        .join('')
    : x.replace('CmdOrCtrl', 'Ctrl').replace('Shift', t('menu.mayusculas'));
/// Lo de editar un texto, igual en las páginas, en la barra y en el panel. La tecla solo se enseña: ya la atiende la casilla.
const editar = (wc, puede, formato) => {
  const x = (label, accelerator, hace, enabled = true) => ({
    label,
    accelerator,
    registerAccelerator: false,
    enabled: !!enabled,
    click: () => {
      wc.focus();
      wc[hace]();
    },
  });
  return {
    deshacer: x(t('comun.deshacer'), 'CmdOrCtrl+Z', 'undo', puede.deshacer),
    rehacer: x(t('menu.rehacer'), MAC ? 'Shift+Cmd+Z' : 'Ctrl+Y', 'redo', puede.rehacer),
    cortar: x(t('comun.cortar'), 'CmdOrCtrl+X', 'cut', puede.cortar),
    copiar: x(t('comun.copiar'), 'CmdOrCtrl+C', 'copy', puede.copiar),
    pegar: x(t('comun.pegar'), 'CmdOrCtrl+V', 'paste', puede.pegar),
    sinFormato: x(t('menu.pegarSinFormato'), 'CmdOrCtrl+Shift+V', 'pasteAndMatchStyle', puede.pegar),
    eliminar: x(t('menu.eliminar'), undefined, 'delete', puede.cortar),
    todo: x(t('menu.seleccionarTodo'), 'CmdOrCtrl+A', 'selectAll', puede.todo),
  };
};
const corto = t => {
  const s = t.trim().replace(/\s+/g, ' ');
  return (s.length > 24 ? s.slice(0, 24) + '…' : s).replace(/&/g, '&&');
};
const SEP = { type: 'separator' };
/// Lo que se le manda al panel: con sus submenús y sin las funciones.
const sinHacer = ({ hacer, sub, ...x }) => (sub ? { ...x, sub: sub.map(sinHacer) } : x);

module.exports = Base =>
  class Menus extends Base {
    menuPagina(p, c, wc = p.vista.webContents) {
      const m = [],
        sep = () => {
          if (m.length && m.at(-1).type !== 'separator') m.push({ type: 'separator' });
        },
        web = /^https?:/.test(c.linkURL);
      if (web) {
        m.push(
          {
            label: t('menu.enlacePestana'),
            click: () => this.nueva(c.linkURL, { delante: false, tras: p }),
          },
          ...(p && !this.emergente
            ? [
                {
                  label: t('menu.enlaceAlLado'),
                  click: () => this.alLado(this.nueva(c.linkURL, { delante: false, tras: p })),
                },
              ]
            : []),
          {
            label: t('menu.enlaceVentana'),
            click: () => new S.Ventana({ privada: this.privada }).nueva(c.linkURL),
          },
        );
        if (!this.privada)
          m.push(
            { label: t('menu.enlacePrivada'), click: () => S.privada(c.linkURL) },
            { label: t('menu.enlaceTor'), click: () => S.conTor(c.linkURL) },
            ...this.enOtroPerfil(c.linkURL),
          );
        sep();
        m.push(
          {
            label: t('menu.guardarEnlace'),
            click: () => {
              wc.session.rusterPreguntar = c.linkURL;
              wc.downloadURL(c.linkURL);
            },
          },
          { label: t('menu.copiarDireccionEnlace'), click: () => K.escribe(c.linkURL) },
          { label: t('menu.qrEnlace'), click: () => this.codigo(c.linkURL) },
        );
        sep();
      } else if (c.linkURL) {
        m.push({ label: t('menu.copiarEnlace'), click: () => K.escribe(c.linkURL.replace(/^(mailto|tel):/, '')) });
        sep();
      }
      const flota = F.debajo(p);
      if (flota) {
        m.push(
          F.estado(p) === 'flota'
            ? { label: t('menu.devolverVideo'), click: () => F.cambia(p) }
            : { label: t('menu.videoFlotante'), click: flota },
          ...(U.estado(p)
            ? [
                {
                  label: U.estado(p) === 'si' ? t('subtitulos.quitar') : t('menu.subtitulosMas'),
                  click: () => U.cambia(this, p),
                },
              ]
            : []),
        );
        sep();
      }
      if (p && /^(video|audio)$/.test(c.mediaType) && /^https?:/.test(c.srcURL)) {
        m.push({ label: t('menu.enviarTele'), click: () => TV().abre(this, c.srcURL.split('#')[0]) });
        sep();
      }
      if (c.mediaType === 'image') {
        m.push(
          {
            label: t('menu.imagenPestana'),
            enabled: /^(https?|data):/.test(c.srcURL),
            click: () => this.nueva(c.srcURL, { tras: p }),
          },
          {
            label: t('menu.guardarImagen'),
            click: () => {
              wc.session.rusterPreguntar = c.srcURL;
              wc.downloadURL(c.srcURL);
            },
          },
          { label: t('menu.copiarImagen'), click: () => wc.copyImageAt(c.x, c.y) },
          { label: t('menu.copiarDireccionImagen'), click: () => K.escribe(c.srcURL) },
          {
            label: t('menu.buscarImagen'),
            // Solo se manda su dirección. Una incrustada en la página o de la red de casa no la podrían ver.
            enabled: buscable(c.srcURL),
            submenu: [
              ...Object.entries(DE_IMAGEN).map(([label, u]) => ({
                label,
                click: () => this.nueva(u + encodeURIComponent(c.srcURL), { tras: p }),
              })),
              { type: 'separator' },
              { label: t('menu.buscarImagenNota'), enabled: false },
            ],
          },
        );
        sep();
      }
      if (c.isEditable) {
        if (c.misspelledWord) {
          for (const s of c.dictionarySuggestions.slice(0, 5))
            m.push({ label: s, click: () => wc.replaceMisspelling(s) });
          m.push({
            label: t('menu.diccionario'),
            click: () => wc.session.addWordToSpellCheckerDictionary(c.misspelledWord),
          });
          sep();
        }
        const e = editar(wc, {
          deshacer: c.editFlags.canUndo,
          rehacer: c.editFlags.canRedo,
          cortar: c.editFlags.canCut,
          copiar: c.editFlags.canCopy,
          pegar: true,
          todo: true,
        });
        m.push(e.deshacer, e.rehacer, SEP, e.cortar, e.copiar, e.pegar, e.sinFormato, e.todo);
        sep();
        const relleno = R.menu(this, p, c);
        if (relleno.length) m.push(...relleno, SEP);
      } else if (c.selectionText.trim()) {
        const s = c.selectionText.trim();
        m.push(
          { label: t('comun.copiar'), role: 'copy' },
          {
            label: t('menu.buscarEso', { texto: corto(s) }),
            click: () => this.nueva(D.busca(s, this.tor), { tras: p }),
          },
          ...(p && I.posible && !this.emergente
            ? [{ label: t('menu.traducirEso', { texto: corto(s) }), click: () => I.seleccion(this, p, s) }]
            : []),
        );
        if (p) m.push({ label: t('voz.titulo'), click: () => this.leeEnVoz(p, s) });
        sep();
      }
      if (p && !c.linkURL && c.mediaType === 'none' && !c.isEditable && !c.selectionText) {
        m.push(
          { label: t('menu.atras'), enabled: wc.navigationHistory.canGoBack(), click: () => this.atras() },
          {
            label: t('menu.adelante'),
            enabled: wc.navigationHistory.canGoForward(),
            click: () => wc.navigationHistory.goForward(),
          },
          { label: t('comun.recargar'), click: () => this.recarga() },
          { type: 'separator' },
          ...(J.enLectura(p) || p.articulo
            ? [
                {
                  label: J.enLectura(p) ? t('menu.salirLectura') : t('lectura.titulo'),
                  click: () => J.cambia(this, p),
                },
                { label: t('menu.leerArticulo'), click: () => this.leeEnVoz(p) },
                { type: 'separator' },
              ]
            : []),
          ...(this.paraLuego(p) && !this.enLista(p)
            ? [{ label: t('menu.guardarLuego'), click: () => this.leeLuego(p) }]
            : []),
          { label: t('menu.guardarComo'), click: () => this.guardaPagina() },
          { label: t('menu.imprimir'), click: () => wc.print() },
          {
            label: t('menu.qrPagina'),
            enabled: /^https?:/.test(wc.getURL()),
            click: () => this.codigo(wc.getURL()),
          },
          {
            label: t('menu.verFuente'),
            enabled: /^https?:/.test(wc.getURL()),
            click: () => this.nueva('view-source:' + wc.getURL(), { tras: p }),
          },
        );
        sep();
      }
      const suyo = p ? Z.menu(wc, c) : [];
      if (suyo.length) {
        m.push(...suyo);
        sep();
      }
      m.push({ label: t('menu.inspeccionar'), click: () => wc.inspectElement(c.x, c.y) });
      Menu.buildFromTemplate(m).popup({ window: this.w });
    }
    /// Solo si hay más de uno. Una web de la lista privada de este se abre en el otro sin dejar rastro, aunque allí no esté en la suya.
    enOtroPerfil(u) {
      if (!P.hay()) return [];
      const x = D.datos().mayores === true && D.deLista(u),
        como = x ? [x.modo === 'tor' ? '--tor' : '--incognito'] : [];
      return [
        {
          label: t('menu.enlacePerfil'),
          submenu: P.todos()
            .filter(p => !p.actual)
            .map(p => ({ label: p.nombre.replace(/&/g, '&&'), click: () => P.lanza(P.deNombre(p.id), [...como, u]) })),
        },
      ];
    }
    /// El del botón de la barra: cambiar de perfil es abrir su ventana.
    menuPerfiles() {
      if (this.abierto?.tipo === 'menu' || Date.now() - this.menuCerrado < 250) return this.cierraPanel(['menu']);
      this.menu = [
        ...P.todos().map(({ id, nombre, color, letra, actual }) => ({
          texto: nombre,
          color,
          letra,
          si: actual,
          hacer: () => (actual ? null : P.lanza(P.deNombre(id))),
        })),
        { sep: true },
        { texto: t('menu.gestionarPerfiles'), hacer: () => this.abreInterna('ruster://ajustes/#perfiles') },
      ];
      this.abre('menu', { lista: this.menu.map(sinHacer) });
    }
    /// El de una casilla: la de la dirección (`wc` es la barra) o una del panel. `x` es lo que cuenta ui/field-menu.js.
    async menuCasilla(wc, x) {
      const barra = wc === this.w.webContents,
        texto = String(x.texto),
        sel = texto.slice(x.a, x.b);
      // Antes de esperar: mientras está el menú, el panel no se cierra aunque pierda el foco.
      this.enCasilla = true;
      // En el motor nuevo contesta con una promesa, y si no hay texto o falla, vacío.
      const una = t => t.replace(/\s*[\r\n]+\s*/g, ' ').trim(),
        copiado = una(await K.lee());
      if (this.w.isDestroyed()) return;
      const e = editar(wc, {
          deshacer: x.deshacer,
          rehacer: x.rehacer,
          cortar: sel && !x.clave && !x.fija,
          copiar: sel && !x.clave,
          pegar: copiado && !x.fija,
          todo: texto && sel !== texto,
        }),
        m = [e.deshacer, e.rehacer, SEP, e.cortar, e.copiar];
      if (x.clave) e.eliminar.enabled = !!sel;
      let seVa = false;
      const va = t => {
        seVa = true;
        this.ir(t);
      };
      if (barra) {
        const buscador = this.tor ? 'DuckDuckGo' : D.datos().buscador,
          web = /^https?:/i.test(texto) && D.origen(texto);
        m.unshift(
          {
            label: sel.trim()
              ? t('menu.buscarEsoEn', { texto: corto(sel), buscador })
              : t('menu.buscarEn', { buscador }),
            enabled: !!sel.trim(),
            click: () => va(D.busca(sel.trim(), this.tor)),
          },
          SEP,
        );
        m.push(
          { label: t('menu.enlaceLimpio'), enabled: !!web, click: () => K.escribe(limpia(texto)) },
          {
            label: t('menu.qrPagina'),
            enabled: !!web,
            click: () => {
              seVa = true;
              this.codigo(texto);
            },
          },
        );
      }
      m.push(e.pegar);
      if (barra)
        m.push({
          label: copiado && !D.esDireccion(copiado) ? t('menu.pegarBuscar') : t('menu.pegarIr'),
          enabled: !!copiado,
          // Lo que haya en ese momento, no lo de cuando se abrió el menú.
          click: () => {
            seVa = true;
            return K.lee().then(t => una(t) && this.ir(una(t)));
          },
        });
      m.push(e.eliminar, SEP, e.todo);
      if (app.isEmojiPanelSupported() && !x.fija)
        m.push(SEP, { label: t('menu.emojis'), click: () => app.showEmojiPanel() });
      const callback = () =>
        // En algunos sistemas avisa de que se ha cerrado antes que de lo elegido.
        setTimeout(() => {
          this.enCasilla = false;
          if (this.w.isDestroyed() || wc.isDestroyed()) return;
          if (!seVa) {
            wc.focus();
            wc.send('menu-cerrado');
          } else if (barra) wc.send('menu-cerrado', true);
        }, 60);
      Menu.buildFromTemplate(m).popup({ window: this.w, callback });
    }
    menuPestana(p) {
      const otras = [...ventanas].filter(v => v !== this && v.privada === this.privada && !v.emergente);
      Menu.buildFromTemplate([
        {
          label: t('comun.recargar'),
          click: () =>
            J.enLectura(p) ? this.carga(p, p.url) : p.vista ? p.vista.webContents.reload() : this.despierta(p),
        },
        { label: t('menu.duplicar'), click: () => this.nueva(p.url, { tras: p }) },
        ...this.menuDeLado(p),
        ...this.menuDeGrupos(p),
        {
          label: p.mudo ? t('menu.activarSonido') : t('menu.silenciar'),
          click: () => this.silencia(p),
        },
        ...this.menuDeSueno(p),
        { type: 'separator' },
        {
          label: t('grupos.moverVentana'),
          enabled: this.pestanas.length > 1,
          click: () => this.lleva(p, new S.Ventana({ privada: this.privada })),
        },
        ...otras.map(v => ({
          label: t('menu.moverAEsa', { ventana: (v.actual?.titulo || t('comun.nuevaPestana')).slice(0, 30) }),
          click: () => this.lleva(p, v),
        })),
        { type: 'separator' },
        { label: t('comun.cerrar'), click: () => this.cierra(p) },
        {
          label: t('menu.cerrarDemas'),
          enabled: this.pestanas.some(x => x !== p && !x.fijada),
          click: () => this.pestanas.filter(x => x !== p && !x.fijada).forEach(x => this.cierra(x)),
        },
        {
          label: this.lateral ? t('menu.cerrarAbajo') : t('menu.cerrarDerecha'),
          click: () =>
            this.pestanas
              .slice(this.pestanas.indexOf(p) + 1)
              .filter(x => !x.fijada)
              .forEach(x => this.cierra(x)),
        },
        { label: t('menu.reabrir'), enabled: !!this.cerradas.length, click: () => this.reabre() },
      ]).popup({ window: this.w });
    }
    /// Va en el panel y no en un menú del sistema: esos no dicen cuánto miden y se salían de la ventana.
    menuPrincipal() {
      if (this.abierto?.tipo === 'menu' || Date.now() - this.menuCerrado < 250) return this.cierraPanel(['menu']);
      const a = (texto, tecla, hacer, mas) => ({ texto, tecla: tecla && atajo(tecla), hacer, ...mas }),
        sep = { sep: true };
      this.menu = [
        a(t('comun.nuevaPestana'), 'CmdOrCtrl+T', () => this.nueva()),
        a(t('menu.nuevaVentana'), 'CmdOrCtrl+N', () => new S.Ventana().nueva()),
        a(t('menu.nuevaPrivada'), 'CmdOrCtrl+Shift+N', () => S.privada()),
        a(t('menu.nuevaPrivadaTor'), 'Alt+Shift+N', () => S.conTor()),
        ...(this.tor
          ? [
              a(t('menu.nuevoCircuito'), undefined, () => S.nuevoCircuito(this)),
              a(t('menu.nuevaIdentidad'), undefined, () => S.nuevaIdentidad()),
            ]
          : []),
        a(t('menu.reabrir'), 'CmdOrCtrl+Shift+T', () => this.reabre(), { no: !this.cerradas.length }),
        a(t('menu.buscarPestanas'), 'CmdOrCtrl+Shift+A', () => this.listaPestanas()),
        sep,
        a(t('paginas.historial'), MAC ? 'Cmd+Y' : 'Ctrl+H', () => this.abreInterna('ruster://historial/')),
        a(t('comun.marcadores'), 'CmdOrCtrl+Shift+O', () => this.abreInterna('ruster://favoritos/')),
        ...(this.privada ? [] : [a(t('menu.listaLectura'), undefined, () => this.listaLectura())]),
        a(t('menu.barraMarcadores'), 'CmdOrCtrl+Shift+B', () => this.cambiaBarra(), { si: !!D.datos().barra }),
        a(t('paginas.descargas'), MAC ? 'Alt+Cmd+L' : 'Ctrl+J', () => this.abreInterna('ruster://descargas/')),
        a(t('paginas.claves'), undefined, () => this.abreInterna('ruster://claves/')),
        ...this.menuExtensiones(a),
        sep,
        { texto: t('menu.zoom'), zoom: this.porciento() },
        a(t('menu.pantallaCompleta'), MAC ? 'Ctrl+Cmd+F' : 'F11', () => this.w.setFullScreen(!this.w.isFullScreen())),
        a(t('menu.buscarPagina'), 'CmdOrCtrl+F', () => this.abre('buscar')),
        ...(J.enLectura(this.actual) || this.actual?.articulo
          ? [
              a(t('lectura.titulo'), MAC ? 'Alt+Cmd+R' : 'Alt+R', () => J.cambia(this), {
                si: J.enLectura(this.actual),
              }),
              a(t('voz.titulo'), undefined, () => this.leeEnVoz(this.actual)),
            ]
          : []),
        ...(I.puede(this) ? [a(t('menu.traducirPagina'), undefined, () => I.ensena(this))] : []),
        ...(U.estado(this.actual)
          ? [a(t('menu.subtitulos'), undefined, () => U.cambia(this), { si: U.estado(this.actual) === 'si' })]
          : []),
        ...(F.estado(this.actual)
          ? [
              a(t('menu.videoFlotante'), undefined, () => F.cambia(this.actual), {
                si: F.estado(this.actual) === 'flota',
              }),
            ]
          : []),
        ...(TV().enTele(this) || TV().posible(this.actual)
          ? [a(TV().enTele(this) ? t('menu.enLaTele') : t('menu.enviarVideoTele'), undefined, () => TV().abre(this))]
          : []),
        sep,
        a(t('menu.imprimir'), 'CmdOrCtrl+P', () => this.wc?.print()),
        a(t('menu.capturar'), 'CmdOrCtrl+Shift+S', () => this.capturar()),
        ...(PDF().puede(this.actual)
          ? [a(t('menu.escribirPDF'), undefined, () => PDF().escribe(this, this.actual))]
          : [a(t('menu.guardarPDF'), undefined, () => this.guardaPDF())]),
        a(t('menu.guardarPagina'), 'CmdOrCtrl+S', () => this.guardaPagina()),
        ...(S.Ventana.bajable(this.actual?.url || '', true)
          ? [a(t('menu.bajarDeAqui'), undefined, () => this.abre('bajar', { titulo: this.actual.titulo }))]
          : []),
        a(t('menu.panelClaude'), undefined, () => this.panelClaude(), { si: !!this.claude }),
        a(t('paginas.tareas'), MAC ? undefined : 'Shift+Esc', () => this.abreInterna('ruster://tareas/')),
        a(t('menu.desarrolladores'), MAC ? 'Alt+Cmd+I' : 'F12', () => this.herramientas()),
        sep,
        a(t('paginas.ajustes'), 'CmdOrCtrl+,', () => this.abreInterna('ruster://ajustes/')),
        a(t('menu.salir'), MAC ? 'Cmd+Q' : undefined, () => S.Ventana.salir()),
      ];
      this.abre('menu', { lista: this.menu.map(sinHacer) });
    }
    porciento(wc = this.wc) {
      return t('comun.porciento', { n: Math.round((wc?.getZoomFactor() || 1) * 100) });
    }
    /// Lo elegido en el menú. El zoom lo deja abierto, para darle varias veces.
    menuHace(x) {
      if (this.abierto?.tipo !== 'menu') return;
      if (x?.zoom !== undefined) {
        this.zoom(Math.sign(+x.zoom) || 0);
        return this.alPanel({ zoom: this.porciento() });
      }
      // En un submenú llega «3.1».
      const h = String(x)
        .split('.')
        .reduce((l, i) => (l?.sub || l)?.[i], this.menu);
      if (!h?.hacer || h.no) return;
      this.cierraPanel();
      h.hacer();
    }
    nombre(ext) {
      return (
        (this.actual?.titulo || t('menu.archivoPagina'))
          .replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ')
          .trim()
          .slice(0, 120) + ext
      );
    }
    async guardaPagina() {
      const wc = this.wc,
        r = await dialog.showSaveDialog(this.w, {
          defaultPath: path.join(S.Ventana.carpetaDescargas(this.privada), this.nombre('.html')),
        });
      if (r.filePath)
        wc.savePage(r.filePath, 'HTMLComplete').then(
          () => this.avisa(t('menu.paginaGuardada')),
          () => this.avisa(t('captura.noGuardada')),
        );
    }
    /// Para abrirla en el móvil. Sin lo que rastrea ni la contraseña que pueda llevar la dirección.
    codigo(u) {
      const x = new URL(limpia(u));
      x.username = x.password = '';
      this.abre('qr', { url: x.href, nombre: D.huesped(x.href) });
    }
    async guardaQR(b) {
      const r = await dialog.showSaveDialog(this.w, {
        defaultPath: path.join(S.Ventana.carpetaDescargas(this.privada), t('menu.archivoQR') + '.png'),
      });
      if (!r.filePath) return;
      fs.promises.writeFile(r.filePath, b).then(
        () => this.avisa(t('menu.qrGuardado')),
        () => this.avisa(t('captura.noGuardada')),
      );
    }
    async guardaPDF() {
      const wc = this.wc,
        r = await dialog.showSaveDialog(this.w, {
          defaultPath: path.join(S.Ventana.carpetaDescargas(this.privada), this.nombre('.pdf')),
        });
      if (r.filePath)
        try {
          fs.writeFileSync(r.filePath, await wc.printToPDF({ printBackground: true }));
          this.avisa(t('menu.pdfGuardado'), { texto: t('comun.abrir'), hacer: () => shell.openPath(r.filePath) });
        } catch {
          this.avisa(t('menu.pdfNo'));
        }
    }
  };
