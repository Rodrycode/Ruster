'use strict';
// Lo que enseña la barra y lo que se hace desde ella: ir a una dirección, atrás, recargar, guardarla en una columna.
const D = require('../storage/data'),
  C = require('../storage/columns'),
  E = require('../shield/shield'),
  T = require('../network/tor'),
  S = require('./shared'),
  { iconoDe } = require('./favicons');
const { INICIO, ventanas } = S;
const INTERNAS = ['inicio', 'historial', 'favoritos', 'descargas', 'claves', 'ajustes'];

/// Lo que va a la izquierda del título: el favicon o, si no hay, el nombre de un dibujo de ui/drawings.js.
function iconoPestana(p, privada) {
  const wc = p.vista?.webContents,
    // La de error guarda en `p.url` la dirección que ha fallado.
    u = (wc && !wc.isDestroyed() && wc.getURL()) || p.url,
    interna = /^ruster:\/\/(\w+)\//.exec(u.startsWith('ruster://error/') ? u : p.url)?.[1];
  if (interna) return { dibujo: INTERNAS.includes(interna) ? interna : 'error' };
  // Sin abrir aún, el que se tenga guardado de esa web. En una privada no: sale de lo visitado en la normal.
  const icono = p.icono || (!p.vista && !privada && iconoDe(p.url));
  // Mientras se baja no se pone el globo, para que no parpadee.
  return icono ? { icono } : { dibujo: p.bajaIcono ? '' : 'globo' };
}

module.exports = Base =>
  class Barra extends Base {
    pinta() {
      if (!this.pendiente) {
        this.pendiente = true;
        setImmediate(() => {
          this.pendiente = false;
          try {
            this.pintaYa();
          } catch (e) {
            // Se puede cerrar mientras se pinta, y entonces ya no hay nada que pintar.
            if (!this.w.isDestroyed()) throw e;
          }
        });
      }
    }
    pintaYa() {
      if (this.w.isDestroyed()) return;
      const p = this.actual,
        h = this.wc?.navigationHistory,
        o = p && D.origen(p.url);
      this.w.setTitle(
        this.web
          ? p?.titulo || this.web.nombre
          : (p?.titulo || 'Nueva pestaña') +
              (this.tor ? ' — Ruster (Tor)' : this.privada ? ' — Ruster (privada)' : ' — Ruster'),
      );
      const avance = S.Ventana.avance(this);
      if (avance !== this.avanceVisto) {
        this.avanceVisto = avance;
        this.w.setProgressBar(avance === null ? -1 : avance < 0 ? (process.platform === 'win32' ? 2 : 0) : avance);
      } // En la barra de tareas o el Dock.
      this.w.webContents.send('estado', {
        pestanas: this.pestanas.map(x => ({
          id: x.id,
          titulo: x.titulo || (x.url === INICIO ? 'Nueva pestaña' : x.url.replace(/^https?:\/\/(www\.)?/, '')),
          ...iconoPestana(x, this.privada),
          cargando: x.cargando,
          suena: x.suena,
          mudo: x.mudo,
        })),
        tor: this.tor ? T.texto() : null,
        actual: p?.id,
        url: !p || p.url === INICIO ? '' : p.url,
        atras: h?.canGoBack(),
        adelante: h?.canGoForward(),
        cargando: p?.cargando,
        interna: !!p && !o,
        segura: p?.url.startsWith('https:') && !this.avisada(p),
        web: this.web && (p?.titulo || this.web.nombre),
        bajar: !this.emergente && S.Ventana.bajable(p?.url || '', false, p),
        escudo: E.encendido(p?.url || ''),
        quitados: p?.quitados || 0,
        listas: E.avisoListas(),
        favorita: !!p && C.donde(p.url).length > 0,
        barra: this.verBarra() ? C.marcadores().map(({ url, titulo }) => ({ url, titulo, icono: iconoDe(url) })) : null,
        claude: !!this.claude,
        maximizada: this.w.isMaximized(),
        completa: this.completa,
        enfocada: this.w.isFocused(),
        bajando: S.abrirDescargas(this).filter(x => x.estado === 'progressing').length,
        avance,
        hecho: this.hecho || 0,
      });
    }
    avisada(p) {
      return S.Ventana.confiadas.has(D.huesped(p.url));
    }
    enfocaBarra() {
      if (this.emergente) return;
      this.w.webContents.focus();
      this.w.webContents.send('enfoca');
    }
    /// Una web de la lista privada, escrita en otra clase de ventana, se abre en la suya. De Tor nunca se baja a incógnito.
    porLista(u) {
      const x = !this.web && D.datos().mayores === true && D.deLista(u);
      if (!x || (x.modo === 'tor' ? this.tor : this.privada)) return null;
      const n = S.abreComo(u, x.modo);
      n.avisa(x.modo === 'tor' ? 'Se abre con Tor: está en tu lista' : 'Se abre de incógnito: está en tu lista');
      return n;
    }
    ir(t) {
      if (/^magnet:/i.test(t.trim())) {
        this.cierraPanel();
        return S.Ventana.magnet?.(this, t.trim());
      }
      const u = D.direccion(t, this.tor);
      if (!u || !this.actual) return;
      const supuesta = u.startsWith('https:') && !/^https:/i.test(t.trim()) && !u.includes('?q=') ? u : null;
      this.cierraPanel();
      const otra = this.porLista(u);
      if (otra) {
        otra.actual.supuesta = supuesta;
        return this.pinta();
      }
      this.actual.supuesta = supuesta;
      this.carga(this.actual, u);
      this.wc.focus();
      this.pinta();
    }
    atras() {
      const h = this.wc?.navigationHistory;
      if (!h?.canGoBack()) return;
      const i = h.getActiveIndex(),
        e = h.getEntryAtIndex(i)?.url.startsWith('ruster://error/');
      if (e && i > 1) h.goToIndex(i - 2);
      else h.goBack();
    }
    recarga(todo) {
      const wc = this.wc;
      if (!wc) return;
      {
        const p = this.actual,
          r = p.recargada,
          t = Date.now();
        p.recargada = { url: p.url, t, n: r?.url === p.url && t - r.t < 60e3 ? r.n + 1 : 1 };
      }
      if (wc.getURL().startsWith('ruster://error/')) this.carga(this.actual, this.actual.url);
      else todo ? wc.reloadIgnoringCache() : wc.reload();
    }
    /// La estrella: en qué columnas está esta página, para ponerla o quitarla.
    guardar() {
      if (this.abierto?.tipo === 'guardar') return this.cierraPanel();
      const p = this.actual;
      if (!p || !D.origen(p.url) || this.emergente) return;
      this.abre('guardar', this.sitios({ url: p.url, titulo: p.titulo || p.url }));
    }
    sitios({ url, titulo }) {
      const en = C.donde(url);
      return {
        url,
        titulo,
        lista: C.propias().map(({ id, nombre, color }) => ({ id, nombre, color, si: en.includes(id) })),
      };
    }
    /// Lo marcado en ese menú. Se queda abierto, por si va a varias. Con `nueva`, primero se crea la columna.
    guardaEn({ c, si, nueva }) {
      if (this.abierto?.tipo !== 'guardar') return;
      const { url, titulo } = this.abierto.datos,
        a = nueva ? C.crea({ nombre: nueva }) : c;
      if (nueva || si) C.pon({ url, titulo, a });
      else C.quita(url, a);
      this.abierto.datos = this.sitios({ url, titulo });
      this.muestra();
    }
    cambiaBarra() {
      D.datos().barra = !D.datos().barra;
      D.guardar();
      for (const v of ventanas) v.coloca();
      S.todas();
    }
    abreInterna(u) {
      const y = this.pestanas.find(p => p.url.startsWith(u));
      if (y) this.elige(y);
      else if (this.actual?.url === INICIO) this.carga(this.actual, u);
      else this.nueva(u);
    }
  };
