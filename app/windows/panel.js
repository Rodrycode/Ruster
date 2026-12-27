'use strict';
// El panel que va encima de la página: sugerencias, escudo, descargas, buscar, avisos y preguntas de las webs. Y el de Claude, al lado.
const { WebContentsView } = require('electron');
const P = require('../network/proxy'),
  S = require('./shared');
const { PREF, deWC, CALLA } = S;

module.exports = Base =>
  class Panel extends Base {
    panelClaude() {
      if (this.claude) {
        const c = this.claude;
        this.claude = null;
        this.w.contentView.removeChildView(c);
        c.webContents.close();
      } else {
        this.cierraLateral();
        this.claude = new WebContentsView({ webPreferences: { ...PREF, session: this.ses } });
        const wc = this.claude.webContents;
        deWC.set(wc, { v: this });
        this.teclas(wc);
        this.w.contentView.addChildView(this.claude, 0);
        const va = () => {
          if (!wc.isDestroyed()) wc.loadURL('https://claude.ai/new').catch(() => {});
        };
        P.espera(this.ses)
          .then(() => (this.tor ? this.conTor() : this.conVpn()))
          .then(va, va);
        wc.setWindowOpenHandler(d => {
          if (/^https?:/.test(d.url)) this.nueva(d.url);
          return { action: 'deny' };
        });
        wc.on('context-menu', (_, c) => this.menuPagina(null, c, wc));
      }
      this.coloca();
      this.pinta();
    }
    abre(tipo, datos = {}) {
      if (this.abierto?.tipo === 'torrent' && tipo !== 'torrent') this.mirando?.cancela();
      if (tipo !== 'captura') this.sueltaCaptura();
      this.abierto = { tipo, datos };
      this.muestra();
      if (!['sugerencias', 'aviso', 'defecto', 'version', 'rellenar'].includes(tipo)) this.panel.webContents.focus();
    }
    cierraPanel(tipos) {
      if (this.abierto && (!tipos || tipos.includes(this.abierto.tipo))) {
        if (this.abierto.tipo === 'buscar') this.wc?.stopFindInPage('keepSelection');
        if (this.abierto.tipo === 'torrent') this.mirando?.cancela();
        if (this.abierto.tipo === 'captura') this.sueltaCaptura();
        this.abierto = null;
        this.muestra();
      }
    }
    avisa(texto, boton) {
      if (this.w.isDestroyed()) return;
      const a = { tipo: 'aviso', datos: { texto, boton: boton?.texto }, hacer: boton?.hacer };
      if (this.abierto && this.abierto.tipo !== 'aviso') return;
      this.abierto = a;
      this.muestra();
      setTimeout(
        () => {
          if (this.abierto === a) {
            this.abierto = null;
            this.muestra();
          }
        },
        boton ? 12000 : 2500,
      );
    }
    /// Pregunta de una web; responde `null` si se cierra o se cambia de página.
    pide(p, tipo, datos, sigue) {
      return new Promise(s => {
        if (p.pedidos.length > 8) return s(null);
        const x = {
          tipo,
          datos,
          sigue,
          fin: r => {
            const v = deWC.get(p.vista?.webContents)?.v;
            // La página puede quitarla mientras se escribe el PIN: que no le llegue lo que falta.
            if (tipo === 'pin-passkey' && v?.enPanel === x) v.calla = Date.now() + CALLA;
            p.pedidos = p.pedidos.filter(y => y !== x);
            s(r);
            v?.muestra();
          },
        };
        p.pedidos.push(x);
        const v = deWC.get(p.vista?.webContents)?.v;
        if (v) {
          v.muestra();
          if (
            v.actual === p &&
            !['permiso', 'aparato', 'guardar-clave', 'guardar-direccion', 'passkey', 'claude'].includes(tipo)
          )
            v.panel.webContents.focus();
        }
      });
    }
    muestra() {
      if (this.w.isDestroyed()) return;
      this.colocaBanda();
      if (this.actual?.par) this.pinta(); // La otra puede tener una pregunta esperando.
      const x = this.abierto || this.actual?.pedidos[0];
      this.enPanel = x;
      if (!x) {
        if (this.panel.webContents.isFocused()) this.wc?.focus();
        this.medida = null;
        this.panel.setVisible(false);
        return this.alPanel(null);
      }
      const [an, al] = this.w.getContentSize();
      this.alPanel({ tipo: x.tipo, datos: x.datos, ancho: an, alto: al - this.altoPanel });
    }
    alPanel(d) {
      if (!this.panel.webContents.isDestroyed()) this.panel.webContents.send('panel', d);
    }
    colocaPanel() {
      const m = this.medida,
        x = this.enPanel;
      if (!m || !x) return;
      const [w, h] = this.w.getContentSize(),
        a = this.altoPanel,
        an = Math.min(m.w, w),
        al = Math.min(m.h, h - a);
      const izq =
        {
          sugerencias: Math.min(m.x ?? 120, w - an),
          aviso: Math.min((w + this.columna().ancho - an) >> 1, w - an),
          permiso: 90,
          aparato: 90,
          passkey: 90,
          'pin-passkey': 90,
          escudo: w - an - 90,
          traducir: w - an - 90,
          menu: w - an,
          extensiones: Math.min((x.datos.der ?? w) - an + 14, w - an),
          extension: Math.max(0, w - an) >> 1,
          descargas: w - an - 40,
          bajar: w - an - 80,
          guardar: w - an - 90,
          lecturas: w - an - 90,
          avanzada: w - an - 40,
          lista: w - an - 40,
          torrent: w - an - 40,
          buscar: w - an - 60,
          'guardar-clave': w - an - 60,
          'guardar-direccion': w - an - 60,
          rellenar: Math.min((x.datos.ancla?.x ?? 0) - 14, w - an),
        }[x.tipo] ?? (w - an) >> 1;
      // La de rellenar, pegada a su campo: debajo o, si no cabe, encima.
      const campo = x.tipo === 'rellenar' && x.datos.ancla,
        bajo = campo && campo.y + campo.al,
        y = !campo
          ? x.tipo === 'aviso'
            ? h - al - 16
            : a
          : bajo + al <= h
            ? bajo
            : campo.y - al + 12 >= a
              ? campo.y - al + 12
              : Math.max(a, h - al);
      this.panel.setBounds({ x: Math.max(0, izq), y, width: an, height: al });
      this.panel.setVisible(true);
    }
  };
