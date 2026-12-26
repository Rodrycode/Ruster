'use strict';
// Los menús: el de los tres puntos, el de la página, el de la pestaña y el de los marcadores. Y guardar la página.
const { Menu, clipboard, dialog, shell } = require('electron'),
  fs = require('fs'),
  path = require('path');
const C = require('../storage/columns'),
  D = require('../storage/data'),
  S = require('./shared');
const { MAC, ventanas } = S;
/// Las teclas, como las escribe cada sistema.
const atajo = t =>
  MAC
    ? t
        .split('+')
        .map(k => ({ CmdOrCtrl: '⌘', Cmd: '⌘', Ctrl: '⌃', Alt: '⌥', Shift: '⇧' })[k] || k)
        .sort((a, b) => (('⌃⌥⇧⌘'.indexOf(a) + 5) % 5) - (('⌃⌥⇧⌘'.indexOf(b) + 5) % 5))
        .join('')
    : t.replace('CmdOrCtrl', 'Ctrl').replace('Shift', 'Mayús');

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
            label: 'Abrir enlace en una pestaña nueva',
            click: () => this.nueva(c.linkURL, { delante: false, tras: p }),
          },
          {
            label: 'Abrir enlace en una ventana nueva',
            click: () => new S.Ventana({ privada: this.privada }).nueva(c.linkURL),
          },
        );
        if (!this.privada)
          m.push(
            { label: 'Abrir enlace en una ventana privada', click: () => S.privada(c.linkURL) },
            { label: 'Abrir enlace en una ventana con Tor', click: () => S.conTor(c.linkURL) },
          );
        sep();
        m.push(
          {
            label: 'Guardar enlace como…',
            click: () => {
              wc.session.rusterPreguntar = c.linkURL;
              wc.downloadURL(c.linkURL);
            },
          },
          { label: 'Copiar dirección del enlace', click: () => clipboard.writeText(c.linkURL) },
        );
        sep();
      } else if (c.linkURL) {
        m.push({ label: 'Copiar enlace', click: () => clipboard.writeText(c.linkURL.replace(/^(mailto|tel):/, '')) });
        sep();
      }
      if (c.mediaType === 'image') {
        m.push(
          {
            label: 'Abrir imagen en una pestaña nueva',
            enabled: /^(https?|data):/.test(c.srcURL),
            click: () => this.nueva(c.srcURL, { tras: p }),
          },
          {
            label: 'Guardar imagen como…',
            click: () => {
              wc.session.rusterPreguntar = c.srcURL;
              wc.downloadURL(c.srcURL);
            },
          },
          { label: 'Copiar imagen', click: () => wc.copyImageAt(c.x, c.y) },
          { label: 'Copiar dirección de la imagen', click: () => clipboard.writeText(c.srcURL) },
        );
        sep();
      }
      if (c.isEditable) {
        if (c.misspelledWord) {
          for (const s of c.dictionarySuggestions.slice(0, 5))
            m.push({ label: s, click: () => wc.replaceMisspelling(s) });
          m.push({
            label: 'Añadir al diccionario',
            click: () => wc.session.addWordToSpellCheckerDictionary(c.misspelledWord),
          });
          sep();
        }
        m.push(
          { label: 'Deshacer', role: 'undo' },
          { label: 'Rehacer', role: 'redo' },
          { type: 'separator' },
          { label: 'Cortar', role: 'cut', enabled: c.editFlags.canCut },
          { label: 'Copiar', role: 'copy', enabled: c.editFlags.canCopy },
          { label: 'Pegar', role: 'paste' },
          { label: 'Pegar sin formato', role: 'pasteAndMatchStyle' },
          { label: 'Seleccionar todo', role: 'selectAll' },
        );
        sep();
      } else if (c.selectionText.trim()) {
        const s = c.selectionText.trim(),
          corto = s.length > 24 ? s.slice(0, 24) + '…' : s;
        m.push(
          { label: 'Copiar', role: 'copy' },
          {
            label: `Buscar «${corto.replace(/&/g, '&&')}»`,
            click: () => this.nueva(D.busca(s, this.tor), { tras: p }),
          },
        );
        sep();
      }
      if (p && !c.linkURL && c.mediaType === 'none' && !c.isEditable && !c.selectionText) {
        m.push(
          { label: 'Atrás', enabled: wc.navigationHistory.canGoBack(), click: () => this.atras() },
          {
            label: 'Adelante',
            enabled: wc.navigationHistory.canGoForward(),
            click: () => wc.navigationHistory.goForward(),
          },
          { label: 'Recargar', click: () => this.recarga() },
          { type: 'separator' },
          { label: 'Guardar como…', click: () => this.guardaPagina() },
          { label: 'Imprimir…', click: () => wc.print() },
          {
            label: 'Ver código fuente',
            enabled: /^https?:/.test(wc.getURL()),
            click: () => this.nueva('view-source:' + wc.getURL(), { tras: p }),
          },
        );
        sep();
      }
      m.push({ label: 'Inspeccionar', click: () => wc.inspectElement(c.x, c.y) });
      Menu.buildFromTemplate(m).popup({ window: this.w });
    }
    menuPestana(p) {
      const otras = [...ventanas].filter(v => v !== this && v.privada === this.privada && !v.emergente);
      Menu.buildFromTemplate([
        { label: 'Recargar', click: () => p.vista?.webContents.reload() },
        { label: 'Duplicar', click: () => this.nueva(p.url, { tras: p }) },
        {
          label: p.mudo ? 'Activar el sonido' : 'Silenciar',
          enabled: !!p.vista,
          click: () => {
            p.mudo = !p.mudo;
            p.vista.webContents.setAudioMuted(p.mudo);
            this.pinta();
          },
        },
        { type: 'separator' },
        {
          label: 'Mover a una ventana nueva',
          enabled: this.pestanas.length > 1,
          click: () => this.lleva(p, new S.Ventana({ privada: this.privada })),
        },
        ...otras.map(v => ({
          label: 'Mover a «' + (v.actual?.titulo || 'Nueva pestaña').slice(0, 30) + '»',
          click: () => this.lleva(p, v),
        })),
        { type: 'separator' },
        { label: 'Cerrar', click: () => this.cierra(p) },
        {
          label: 'Cerrar las demás',
          enabled: this.pestanas.length > 1,
          click: () => this.pestanas.filter(x => x !== p).forEach(x => this.cierra(x)),
        },
        {
          label: 'Cerrar las de la derecha',
          click: () => this.pestanas.slice(this.pestanas.indexOf(p) + 1).forEach(x => this.cierra(x)),
        },
        { label: 'Volver a abrir la cerrada', enabled: !!this.cerradas.length, click: () => this.reabre() },
      ]).popup({ window: this.w });
    }
    menuFavorito(i) {
      const f = C.marcadores(),
        x = f[i];
      if (!x) return;
      /// Delante de la que esté en ese sitio; pasada la última, al final.
      const mueve = n => C.pon({ url: x.url, a: 'marcadores', antes: f[n]?.url ?? null });
      Menu.buildFromTemplate([
        { label: 'Abrir en una pestaña nueva', click: () => this.nueva(x.url) },
        { label: 'Abrir en una ventana privada', click: () => S.privada(x.url) },
        { type: 'separator' },
        { label: 'Mover a la izquierda', enabled: i > 0, click: () => mueve(i - 1) },
        { label: 'Mover a la derecha', enabled: i < f.length - 1, click: () => mueve(i + 2) },
        { type: 'separator' },
        { label: 'Editar…', click: () => this.abreInterna('ruster://favoritos/') },
        {
          label: 'Quitar',
          click: () => C.quita(x.url, 'marcadores'),
        },
      ]).popup({ window: this.w });
    }
    /// Va en el panel y no en un menú del sistema: esos no dicen cuánto miden y se salían de la ventana.
    menuPrincipal() {
      if (this.abierto?.tipo === 'menu' || Date.now() - this.menuCerrado < 250) return this.cierraPanel(['menu']);
      const a = (texto, tecla, hacer, mas) => ({ texto, tecla: tecla && atajo(tecla), hacer, ...mas }),
        sep = { sep: true };
      this.menu = [
        a('Nueva pestaña', 'CmdOrCtrl+T', () => this.nueva()),
        a('Nueva ventana', 'CmdOrCtrl+N', () => new S.Ventana().nueva()),
        a('Nueva ventana privada', 'CmdOrCtrl+Shift+N', () => S.privada()),
        a('Nueva ventana privada con Tor', 'Alt+Shift+N', () => S.conTor()),
        a('Volver a abrir la cerrada', 'CmdOrCtrl+Shift+T', () => this.reabre(), { no: !this.cerradas.length }),
        sep,
        a('Historial', MAC ? 'Cmd+Y' : 'Ctrl+H', () => this.abreInterna('ruster://historial/')),
        a('Marcadores', 'CmdOrCtrl+Shift+O', () => this.abreInterna('ruster://favoritos/')),
        a('Barra de marcadores', 'CmdOrCtrl+Shift+B', () => this.cambiaBarra(), { si: !!D.datos().barra }),
        a('Descargas', MAC ? 'Alt+Cmd+L' : 'Ctrl+J', () => this.abreInterna('ruster://descargas/')),
        a('Contraseñas', undefined, () => this.abreInterna('ruster://claves/')),
        sep,
        { texto: 'Zoom', zoom: this.porciento() },
        a('Pantalla completa', MAC ? 'Ctrl+Cmd+F' : 'F11', () => this.w.setFullScreen(!this.w.isFullScreen())),
        a('Buscar en la página…', 'CmdOrCtrl+F', () => this.abre('buscar')),
        sep,
        a('Imprimir…', 'CmdOrCtrl+P', () => this.wc?.print()),
        a('Guardar como PDF…', undefined, () => this.guardaPDF()),
        a('Guardar página como…', 'CmdOrCtrl+S', () => this.guardaPagina()),
        ...(S.Ventana.bajable(this.actual?.url || '', true)
          ? [
              a('Bajar música o vídeo de esta página…', undefined, () =>
                this.abre('bajar', { titulo: this.actual.titulo }),
              ),
            ]
          : []),
        a('Panel de Claude', undefined, () => this.panelClaude(), { si: !!this.claude }),
        a('Herramientas para desarrolladores', MAC ? 'Alt+Cmd+I' : 'F12', () => this.herramientas()),
        sep,
        a('Ajustes', 'CmdOrCtrl+,', () => this.abreInterna('ruster://ajustes/')),
        a('Salir', MAC ? 'Cmd+Q' : undefined, () => S.Ventana.salir()),
      ];
      this.abre('menu', { lista: this.menu.map(({ hacer, ...x }) => x) });
    }
    porciento() {
      return Math.round((this.wc?.getZoomFactor() || 1) * 100) + ' %';
    }
    /// Lo elegido en el menú. El zoom lo deja abierto, para darle varias veces.
    menuHace(x) {
      if (this.abierto?.tipo !== 'menu') return;
      if (x?.zoom !== undefined) {
        this.zoom(Math.sign(+x.zoom) || 0);
        return this.alPanel({ zoom: this.porciento() });
      }
      const h = this.menu[x];
      if (!h?.hacer || h.no) return;
      this.cierraPanel();
      h.hacer();
    }
    nombre(ext) {
      return (
        (this.actual?.titulo || 'pagina')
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
          () => this.avisa('Página guardada'),
          () => this.avisa('No se ha podido guardar'),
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
          this.avisa('PDF guardado', { texto: 'Abrir', hacer: () => shell.openPath(r.filePath) });
        } catch {
          this.avisa('No se ha podido crear el PDF');
        }
    }
  };
