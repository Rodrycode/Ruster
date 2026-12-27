'use strict';
// Las pestañas de una ventana: abrirlas, elegirlas, moverlas y cerrarlas.
const { WebContentsView } = require('electron');
const P = require('../network/proxy'),
  T = require('../network/tor'),
  R = require('../network/vpn'),
  Z = require('../extensions/extensions'),
  S = require('./shared'),
  tema = require('./theme'),
  { guardaSesion } = require('./saved-session');
const { INICIO, PREF, deWC, esInterna } = S;
let siguiente = 1;

module.exports = Base =>
  class Pestanas extends Base {
    /// `opciones` llega cuando la abre una web: así conserva la relación con quien la abrió (pagos, inicio de sesión).
    nueva(url, { delante = true, opciones, tras, dormida, titulo } = {}) {
      const p = {
        id: siguiente++,
        url: url || INICIO,
        titulo: titulo || '',
        icono: '',
        cargando: false,
        quitados: 0,
        pedidos: [],
        gesto: 0,
        vista: null,
      };
      const i = tras ? this.pestanas.indexOf(tras) + 1 : this.pestanas.length;
      this.pestanas.splice(i || this.pestanas.length, 0, p);
      if (!dormida) this.despierta(p, opciones);
      if (delante || !this.actual) this.elige(p);
      else this.pinta();
      return p;
    }
    despierta(p, opciones) {
      if (p.vista) return;
      p.vista = new WebContentsView(
        opciones
          ? { ...opciones, webPreferences: { ...opciones.webPreferences, ...PREF } }
          : { webPreferences: { ...PREF, session: this.ses } },
      );
      this.ponFondo(p, p.url);
      p.vista.setVisible(false);
      this.vigila(p);
      this.w.contentView.addChildView(p.vista, 0);
      Z.pestana(this, p);
      if (!opciones) this.carga(p, p.url);
    }
    /// El fondo de lo que se está viendo, que al ir a otra página no es aún el de la dirección pedida.
    ponFondo(p, url) {
      const wc = p.vista?.webContents;
      if (wc && !wc.isDestroyed()) p.vista.setBackgroundColor(tema.fondoPagina(url || wc.getURL() || p.url));
    }
    carga(p, u) {
      p.url = u;
      const w = p.vista.webContents;
      const va = () => {
        if (!w.isDestroyed() && p.url === u) w.loadURL(u).catch(() => {});
      };
      P.espera(this.ses)
        .then(() => (/^(ruster|file|data|about|blob):/.test(u) ? 0 : this.tor ? this.conTor() : this.conVpn()))
        .then(va, va);
    }
    /// Espera a que Tor conecte. Si no puede, la página da error: por la conexión normal no sale.
    conTor() {
      return T.listo().catch(e => {
        this.avisa(e.message);
        throw e;
      });
    }
    /// Lo mismo, si todo Ruster sale por otro país.
    conVpn() {
      return R.listo().catch(e => {
        this.avisa(e.message);
        throw e;
      });
    }
    elige(p) {
      if (!p || this.w.isDestroyed()) return;
      this.despierta(p);
      if (this.completa) this.pantallaCompleta(false);
      const antes = this.actual;
      this.actual = p;
      Z.elegida(this, p);
      if (antes !== p) {
        this.cierraPanel();
        this.cierraBurbuja();
        if (antes?.vista) antes.vista.setVisible(false);
      }
      p.vista.setBounds(this.zona());
      p.vista.setVisible(true);
      if (esInterna(p.url) && p.url === INICIO) this.enfocaBarra();
      else p.vista.webContents.focus();
      this.pinta();
      this.muestra();
      S.avisaInicio(this); // Mientras no se veía no se le ha avisado.
      S.Ventana.alVer?.(this, p);
    }
    mueve(p, i) {
      const l = this.pestanas;
      l.splice(l.indexOf(p), 1);
      l.splice(Math.max(0, Math.min(i, l.length)), 0, p);
      this.pinta();
    }
    /// A otra ventana, con la página viva.
    lleva(p, otra) {
      if (this.privada !== otra.privada) return;
      const i = this.pestanas.indexOf(p);
      this.pestanas.splice(i, 1);
      if (p.vista) {
        this.w.contentView.removeChildView(p.vista);
        otra.w.contentView.addChildView(p.vista, 0);
        deWC.set(p.vista.webContents, { v: otra, p });
        Z.mudada(otra, p);
      }
      if (this.actual === p) {
        this.actual = null;
        this.elige(this.pestanas[Math.min(i, this.pestanas.length - 1)]);
      }
      otra.pestanas.push(p);
      otra.elige(p);
      this.pinta();
      if (!this.pestanas.length) this.w.close();
    }
    cierra(p) {
      if (p.vista && !p.vista.webContents.isDestroyed()) p.vista.webContents.close({ waitForBeforeUnload: true });
      else this.quita(p);
    }
    quita(p) {
      const i = this.pestanas.indexOf(p);
      if (i < 0) return;
      this.pestanas.splice(i, 1);
      p.pedidos.forEach(x => x.fin(null));
      p.pedidos = [];
      if (p.url && !esInterna(p.url)) {
        this.cerradas.push({ url: p.url, titulo: p.titulo });
        if (this.cerradas.length > 25) this.cerradas.shift();
      }
      if (this.w.isDestroyed()) return;
      if (p.vista) this.w.contentView.removeChildView(p.vista);
      if (!this.pestanas.length) {
        this.lista = true;
        return this.w.close();
      }
      if (this.actual === p) {
        this.actual = null;
        if (this.completa) this.pantallaCompleta(false);
        this.elige(this.pestanas.find(x => x.id === p.madre) || this.pestanas[Math.min(i, this.pestanas.length - 1)]);
      }
      if (!this.cerrando) guardaSesion();
      this.pinta();
    }
    reabre() {
      const x = this.cerradas.pop();
      if (x) this.nueva(x.url);
    }
  };
