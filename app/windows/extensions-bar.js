'use strict';
// Las extensiones en la ventana: su línea del menú, la lista del puzle, los iconos fijados y la ventanita de cada una.
const { WebContentsView } = require('electron');
const { Menu, dialog } = require('electron');
const path = require('path');
const S = require('./shared'),
  tema = require('./theme'),
  Z = require('../extensions/extensions'),
  { t } = require('../i18n');
/// Lo que mide una ventanita, como en Chrome.
const MAX = [800, 600],
  MIN = [40, 30],
  /// La cabecera del panel lateral.
  CABEZA = 36;

module.exports = Base =>
  class Extensiones extends Base {
    /// La línea del menú principal.
    menuExtensiones(a) {
      if (!Z.posible) return [];
      if (this.privada)
        return [a(t(this.tor ? 'extensiones.noConTor' : 'extensiones.noEnIncognito'), undefined, null, { no: true })];
      return [
        {
          texto: t('paginas.extensiones'),
          sub: [
            a(t('extensiones.gestionar'), undefined, () => this.abreInterna('ruster://extensiones/')),
            a(t('extensiones.irTienda'), undefined, () => this.nueva(Z.TIENDA + '/')),
          ],
        },
      ];
    }
    /// La lista del puzle. `x.der` es hasta dónde llega el botón, para ponerla debajo.
    listaExtensiones(x) {
      if (this.abierto?.tipo === 'extensiones') return this.cierraPanel();
      const lista = Z.botones(this);
      if (lista) this.abre('extensiones', { lista, der: +x?.der || undefined, y: +x?.y || undefined });
    }
    fijaExtension(id, si) {
      Z.fija(id, si);
      if (this.abierto?.tipo !== 'extensiones') return;
      this.abierto.datos = { ...this.abierto.datos, lista: Z.botones(this) || [] };
      this.muestra();
    }
    /// Como pulsar su icono: abre su ventanita o, si no tiene, le avisa. `x` es dónde está el botón.
    pulsaExtension(id, x) {
      const wc = this.wc;
      if (!wc || this.privada || !Z.cargada(id)) return;
      const de = x?.der ? x : this.abierto?.tipo === 'extensiones' ? this.abierto.datos : null;
      this.cierraPanel();
      // El mismo clic que la cierra al quitarle el foco no la vuelve a abrir.
      const era = this.burbuja?.id === id || (this.cerrada?.id === id && Date.now() - this.cerrada.t < 300);
      this.cierraBurbuja();
      if (era) return;
      Z.toca(id, wc);
      const lado = Z.panelAlPulsar(id, wc.id);
      if (lado) return this.panelExtension?.id === id ? this.cierraLateral() : this.abreLateral(id, lado);
      const u = Z.ventanita(id, wc.id);
      if (u) this.abreBurbuja(id, u, de);
      else Z.avisaPulsada(id, wc.id);
    }
    abreBurbuja(id, url, de) {
      const vista = new WebContentsView({
          webPreferences: { session: this.ses, sandbox: true, contextIsolation: true, enablePreferredSizeMode: true },
        }),
        wc = vista.webContents,
        b = (this.burbuja = { id, vista, de, tam: MIN });
      vista.setBackgroundColor(tema.fondoPagina(url));
      vista.setBorderRadius?.(10);
      // Escondida no se mide: se queda en un punto hasta que dice cuánto ocupa.
      this.w.contentView.addChildView(vista);
      vista.setBounds({ x: 0, y: this.altoBarra, width: 1, height: 1 });
      const mia =
          f =>
          (...a) => {
            if (this.burbuja === b && !this.w.isDestroyed()) f(...a);
          },
        cierra = mia(() => this.cierraBurbuja());
      wc.on(
        'preferred-size-changed',
        mia((_, t) => {
          b.tam = [t.width, t.height];
          this.colocaBurbuja();
          if (!b.lista) wc.focus();
          b.lista = true;
        }),
      );
      wc.on('blur', () => {
        // Un momento de margen: al abrir sus menús también lo pierde.
        if (!wc.isDestroyed() && !wc.isDevToolsOpened()) setTimeout(cierra, 80);
      });
      wc.on('close', cierra); // window.close()
      wc.on('render-process-gone', cierra);
      wc.on('before-input-event', (_, k) => {
        if (k.type === 'keyDown' && k.key === 'Escape') setTimeout(cierra);
      });
      // Desde ella no se navega a otro sitio: lo que abra va a una pestaña.
      wc.on('will-navigate', e => {
        if (e.url.startsWith(`chrome-extension://${id}/`)) return;
        e.preventDefault();
        if (/^https?:/.test(e.url)) this.nueva(e.url);
      });
      wc.setWindowOpenHandler(d => {
        if (/^https?:/.test(d.url) || d.url.startsWith(`chrome-extension://${id}/`)) this.nueva(d.url);
        return { action: 'deny' };
      });
      wc.on('context-menu', (_, c) => this.menuPagina(null, c, wc));
      wc.loadURL(url).then(
        mia(() => wc.focus()),
        cierra,
      );
    }
    /// Bajo su icono y sin salirse de la ventana.
    colocaBurbuja() {
      const { vista, tam, de } = this.burbuja,
        [w, h] = this.w.getContentSize(),
        y = Math.max(this.altoBarra - 2, 0),
        an = Math.min(Math.max(tam[0], MIN[0]), MAX[0], w - 12),
        al = Math.min(Math.max(tam[1], MIN[1]), MAX[1], h - y - 8),
        der = Math.min(+de?.der || w - 50, w - 6);
      vista.setBounds({ x: Math.max(6, Math.round(der - an)), y, width: Math.round(an), height: Math.round(al) });
    }
    cierraBurbuja() {
      const b = this.burbuja;
      if (!b) return;
      this.burbuja = null;
      this.cerrada = { id: b.id, t: Date.now() };
      if (b.vista.webContents.isFocused() && !this.w.isDestroyed()) this.wc?.focus();
      if (!this.w.isDestroyed()) this.w.contentView.removeChildView(b.vista);
      if (!b.vista.webContents.isDestroyed()) b.vista.webContents.close();
    }
    /// El panel lateral de una extensión (`chrome.sidePanel`), donde el de Claude: o uno u otro.
    abreLateral(id, url) {
      if (this.privada || this.w.isDestroyed()) return;
      if (this.panelExtension?.id === id) {
        if (this.panelExtension.wc.getURL() !== url) this.panelExtension.wc.loadURL(url).catch(() => {});
        return;
      }
      if (this.claude) this.panelClaude();
      this.cierraLateral();
      const vista = new WebContentsView({
          webPreferences: { session: this.ses, sandbox: true, contextIsolation: true },
        }),
        cabeza = new WebContentsView({ webPreferences: S.PREF_UI }),
        wc = vista.webContents,
        y = (this.panelExtension = { id, vista, cabeza, wc });
      vista.setBackgroundColor(tema.fondoPagina(url));
      this.w.contentView.addChildView(vista, 0);
      this.w.contentView.addChildView(cabeza, 0);
      for (const x of [wc, cabeza.webContents]) {
        S.deWC.set(x, { v: this });
        this.teclas(x);
      }
      cabeza.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
      cabeza.webContents.on('will-navigate', e => e.preventDefault());
      cabeza.webContents.loadFile(path.join(__dirname, '../ui/side-panel-bar.html'), {
        hash: Z.busca(id)?.nombre || '',
      });
      wc.on('will-navigate', e => {
        if (e.url.startsWith(`chrome-extension://${id}/`)) return;
        e.preventDefault();
        if (/^https?:/.test(e.url)) this.nueva(e.url);
      });
      wc.setWindowOpenHandler(d => {
        if (/^https?:/.test(d.url) || d.url.startsWith(`chrome-extension://${id}/`)) this.nueva(d.url);
        return { action: 'deny' };
      });
      wc.on('context-menu', (_, c) => this.menuPagina(null, c, wc));
      const cierra = () => this.panelExtension === y && this.cierraLateral();
      wc.on('close', cierra); // window.close()
      wc.on('render-process-gone', cierra);
      wc.loadURL(url).catch(() => {});
      this.coloca();
      this.pinta();
    }
    colocaLateral(z) {
      const y = this.panelExtension;
      if (!y) return;
      const [w, h] = this.w.getContentSize(),
        x = z.x + z.width;
      for (const v of [y.vista, y.cabeza]) v.setVisible(!this.completa);
      y.cabeza.setBounds({ x, y: z.y, width: w - x, height: CABEZA });
      y.vista.setBounds({ x, y: z.y + CABEZA, width: w - x, height: Math.max(1, h - z.y - CABEZA) });
    }
    cierraLateral() {
      const y = this.panelExtension;
      if (!y) return;
      this.panelExtension = null;
      for (const v of [y.vista, y.cabeza]) {
        if (!this.w.isDestroyed()) this.w.contentView.removeChildView(v);
        if (!v.webContents.isDestroyed()) v.webContents.close();
      }
      if (this.w.isDestroyed()) return;
      this.coloca();
      this.pinta();
    }
    /// El botón derecho en su icono.
    menuExtension(id) {
      const x = Z.busca(id),
        o = x && Z.opciones(id);
      if (!x) return;
      Menu.buildFromTemplate([
        { label: x.nombre, enabled: false },
        { type: 'separator' },
        { label: t('extensiones.opciones'), enabled: !!o, click: () => this.nueva(o) },
        { label: t('extensiones.quitarBarra'), click: () => Z.fija(id, false) },
        { label: t('extensiones.gestionar'), click: () => this.abreInterna('ruster://extensiones/') },
        { type: 'separator' },
        { label: t('extensiones.quitar'), click: () => this.preguntaQuitar(id).then(si => si && Z.quita(id)) },
      ]).popup({ window: this.w });
    }
    async preguntaQuitar(id) {
      const { response } = await dialog.showMessageBox(this.w, {
        type: 'question',
        message: t('comun.quitarEso', { nombre: Z.busca(id)?.nombre }),
        detail: t('extensiones.seBorra'),
        buttons: [t('comun.quitar'), t('comun.cancelar')],
        defaultId: 0,
        cancelId: 1,
      });
      return response === 0;
    }
    static cierraBurbujas(id) {
      for (const v of S.ventanas) if (v.burbuja?.id === id) v.cierraBurbuja();
    }
  };
