'use strict';
// Las pestañas de una ventana: abrirlas, elegirlas, moverlas y cerrarlas.
const { WebContentsView } = require('electron');
const P = require('../network/proxy'),
  T = require('../network/tor'),
  R = require('../network/vpn'),
  Z = require('../extensions/extensions'),
  U = require('../language/subtitles'),
  S = require('./shared'),
  tema = require('./theme'),
  { guardaSesion } = require('./saved-session'),
  { t } = require('../i18n');
const { INICIO, PREF, deWC, esInterna } = S;
let siguiente = 1;

module.exports = Base =>
  class Pestanas extends Base {
    /// `callada`, al recuperar una ventana: ni se elige ni se ordena hasta que estén todas. Junto a una de un grupo, entra en él.
    /// `opciones` llega cuando la abre una web: así conserva la relación con quien la abrió (pagos, inicio de sesión).
    nueva(url, { delante = true, opciones, tras, dormida, titulo, callada, fijada, grupo } = {}) {
      const p = {
        id: siguiente++,
        // La que abre una web la rellena quien la abre, y puede no llegar nunca a la dirección que dice: hasta que llegue, en blanco.
        url: opciones ? 'about:blank' : url || INICIO,
        deWeb: !!opciones,
        titulo: titulo || '',
        icono: '',
        cargando: false,
        quitados: 0,
        pedidos: [],
        gesto: 0,
        vista: null,
        visto: Date.now(), // La última vez que se vio.
        fijada: !!fijada,
        grupo: grupo || (!tras?.fijada && tras?.grupo) || null,
      };
      const i = tras ? this.pestanas.indexOf(tras) + 1 : this.pestanas.length;
      this.pestanas.splice(i || this.pestanas.length, 0, p);
      if (callada) return p;
      this.ordena();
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
      if (p.mudo) p.vista.webContents.setAudioMuted(true);
      this.ponFondo(p, p.url);
      p.vista.setVisible((p.viendo = false));
      this.vigila(p);
      this.w.contentView.addChildView(p.vista, 0);
      Z.pestana(this, p);
      const s = p.sueno,
        h = p.vista.webContents.navigationHistory;
      p.sueno = null;
      if (s?.entradas?.length) return this.carga(p, p.url, () => h.restore({ entries: s.entradas, index: s.indice }));
      if (s?.sitio)
        p.vista.webContents.once('did-finish-load', () =>
          p.vista?.webContents.executeJavaScript(`scrollTo(${s.sitio.map(Number)})`).catch(() => {}),
        );
      if (!opciones) this.carga(p, p.url);
    }
    /// El fondo de lo que se está viendo, que al ir a otra página no es aún el de la dirección pedida.
    ponFondo(p, url) {
      const wc = p.vista?.webContents;
      if (wc && !wc.isDestroyed()) p.vista.setBackgroundColor(tema.fondoPagina(url || wc.getURL() || p.url));
    }
    /// `como`, si no es yendo sin más a esa dirección: al despertar vuelve con su historial.
    carga(p, u, como) {
      if (/^\s*javascript:/i.test(u)) return;
      const w = p.vista.webContents,
        pide = (p.pide = { u });
      p.url = u;
      const va = async () => {
        if (w.isDestroyed() || p.pide !== pide) return;
        if (p.url === u) await (como ? como() : w.loadURL(u)).catch(() => {});
        if (p.pide !== pide) return;
        p.pide = null;
        p.asienta?.();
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
    /// Sin `foco`, se queda donde esté: se ha pulsado en su página.
    elige(p, { foco = true } = {}) {
      if (!p || this.w.isDestroyed()) return;
      this.despierta(p);
      for (const x of [p, this.otraDe(p)]) {
        const g = this.grupoDe(x);
        if (g) g.plegado = false;
      }
      if (this.completa) this.pantallaCompleta(false);
      if (this.actual !== p) {
        this.cierraPanel(); // Antes de cambiar: lo buscado se quita de la página donde estaba.
        this.sueltaCaptura();
        this.cierraBurbuja();
      }
      this.actual = p;
      Z.elegida(this, p);
      this.enPantalla();
      U.coloca(this);
      if (!foco);
      else if (esInterna(p.url) && p.url === INICIO) this.enfocaBarra();
      else p.vista.webContents.focus();
      this.pinta();
      this.muestra();
      S.avisaInicio(this); // Mientras no se veía no se le ha avisado.
      S.Ventana.alVer?.(this, p);
    }
    /// `grupo`: en cuál queda, o ninguno. Si no se dice, en el de las dos de al lado, si es el mismo.
    mueve(p, i, grupo) {
      const l = this.pestanas;
      l.splice(l.indexOf(p), 1);
      const n = l.filter(x => x.fijada).length;
      i = p.fijada ? Math.min(i, n) : Math.max(i, n);
      l.splice(Math.max(0, Math.min(i, l.length)), 0, p);
      if (!p.fijada) {
        const [a, d] = [l[l.indexOf(p) - 1]?.grupo, l[l.indexOf(p) + 1]?.grupo];
        if (grupo !== undefined) p.grupo = this.grupos.some(g => g.id === grupo) ? grupo : null;
        else if (a && a === d) p.grupo = a;
        else if (p.grupo !== a && p.grupo !== d) p.grupo = null;
      }
      this.recoloca();
    }
    /// A otra ventana, con la página viva. Con `grupo` van varias seguidas, y al final se elige.
    lleva(p, otra, grupo = null) {
      if (this.privada !== otra.privada) return;
      if (this.voz?.p === p) this.callaVoz();
      this.separa(p);
      const i = this.pestanas.indexOf(p);
      this.pestanas.splice(i, 1);
      p.grupo = grupo;
      if (p.vista) {
        this.w.contentView.removeChildView(p.vista);
        otra.w.contentView.addChildView(p.vista, 0);
        p.vista.setVisible((p.viendo = false));
        deWC.set(p.vista.webContents, { v: otra, p });
        Z.mudada(otra, p);
      }
      if (this.actual === p) {
        this.actual = null;
        this.elige(this.pestanas[Math.min(i, this.pestanas.length - 1)]);
      }
      otra.pestanas.push(p);
      otra.ordena();
      if (!grupo) otra.elige(p);
      this.ordena();
      guardaSesion();
      this.pinta();
      if (!this.pestanas.length) this.w.close();
    }
    /// Con el teclado, una fijada no se cierra: se pasa a otra.
    cierraActual() {
      const p = this.actual;
      if (!p?.fijada) return p && this.cierra(p);
      const l = this.visibles().filter(x => x !== p),
        otra = l.find(x => !x.fijada) || l[0];
      if (otra) this.elige(otra);
    }
    cierra(p) {
      this.desvela(p, t('sueno.seCierra'));
      if (p.vista && !p.vista.webContents.isDestroyed()) p.vista.webContents.close({ waitForBeforeUnload: true });
      else this.quita(p);
    }
    quita(p) {
      const i = this.pestanas.indexOf(p);
      if (i < 0) return;
      const otra = this.otraDe(p);
      if (otra) otra.par = p.par = null;
      this.pestanas.splice(i, 1);
      this.ordena();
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
        const l = this.pestanas,
          ve = this.visibles();
        this.elige(otra || l.find(x => x.id === p.madre) || ve.find(x => l.indexOf(x) >= i) || ve.at(-1) || l.at(-1));
      } else if (otra) this.coloca(); // La que queda ocupa todo el sitio.
      if (!this.cerrando) guardaSesion();
      this.pinta();
    }
    reabre() {
      const x = this.cerradas.pop();
      if (x) this.nueva(x.url);
    }
  };
