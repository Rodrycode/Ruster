'use strict';
// Las extensiones en la ventana: su línea del menú, la lista del puzle, los iconos fijados y la ventanita de cada una.
const { WebContentsView } = require('electron');
const { Menu, dialog } = require('electron');
const S = require('./shared'),
  tema = require('./theme'),
  Z = require('../extensions/extensions');
/// Lo que mide una ventanita, como en Chrome.
const MAX = [800, 600],
  MIN = [40, 30];

module.exports = Base =>
  class Extensiones extends Base {
    /// La línea del menú principal.
    menuExtensiones(a) {
      if (!Z.posible) return [];
      if (this.privada)
        return [a(`Extensiones (no ${this.tor ? 'con Tor' : 'en incógnito'})`, undefined, null, { no: true })];
      return [
        {
          texto: 'Extensiones',
          sub: [
            a('Gestionar extensiones', undefined, () => this.abreInterna('ruster://extensiones/')),
            a('Ir a la Web Store', undefined, () => this.nueva(Z.TIENDA + '/')),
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
    /// El botón derecho en su icono.
    menuExtension(id) {
      const x = Z.busca(id),
        o = x && Z.opciones(id);
      if (!x) return;
      Menu.buildFromTemplate([
        { label: x.nombre, enabled: false },
        { type: 'separator' },
        { label: 'Opciones', enabled: !!o, click: () => this.nueva(o) },
        { label: 'Quitar de la barra', click: () => Z.fija(id, false) },
        { label: 'Gestionar extensiones', click: () => this.abreInterna('ruster://extensiones/') },
        { type: 'separator' },
        { label: 'Quitar de Ruster…', click: () => this.preguntaQuitar(id).then(si => si && Z.quita(id)) },
      ]).popup({ window: this.w });
    }
    async preguntaQuitar(id) {
      const { response } = await dialog.showMessageBox(this.w, {
        type: 'question',
        message: `¿Quitar «${Z.busca(id)?.nombre}»?`,
        detail: 'Se borra también lo que haya guardado.',
        buttons: ['Quitar', 'Cancelar'],
        defaultId: 0,
        cancelId: 1,
      });
      return response === 0;
    }
    static cierraBurbujas(id) {
      for (const v of S.ventanas) if (v.burbuja?.id === id) v.cierraBurbuja();
    }
  };
