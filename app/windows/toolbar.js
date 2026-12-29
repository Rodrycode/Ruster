'use strict';
// Lo que enseña la barra y lo que se hace desde ella: ir a una dirección, atrás, recargar, guardarla en una columna.
const D = require('../storage/data'),
  C = require('../storage/columns'),
  E = require('../shield/shield'),
  F = require('./floating-video'),
  P = require('../profiles/profiles'),
  I = require('../language/translate'),
  T = require('../network/tor'),
  R = require('../network/vpn'),
  S = require('./shared'),
  J = require('../reading/reader'),
  { deLectura } = require('../reading/address'),
  Z = require('../extensions/extensions'),
  { iconoDe } = require('./favicons'),
  { esDeCasa } = require('../network/https'),
  { t } = require('../i18n');
const { INICIO, ventanas } = S;

/// El icono de una pestaña. Las dormidas de la última sesión llevan el que Ruster guardara de su web; en una privada no se mira.
const iconoPestana = (x, privada) => x.icono || (!x.vista && !privada ? iconoDe(x.url) : ''),
  /// Y si no hay, qué dibujo va en su lugar: el de cada página de Ruster o un globo. Vacío mientras aún puede llegar el favicon.
  dibujoPestana = x => {
    const wc = x.vista?.webContents;
    if (wc && !wc.isDestroyed() && wc.getURL().startsWith('ruster://error/')) return 'error';
    if (S.esInterna(x.url)) return new URL(x.url).hostname;
    return x.sinIcono || !x.vista ? 'globo' : '';
  };

const torPais = () => require('../network/countries').PAISES[T.pais()] || '';

/// La barra de marcadores: primero las carpetas y luego lo suelto.
const deLaBarra = () => {
  const m = C.marcadores();
  return {
    carpetas: C.carpetas().map(k => ({ ...k, n: m.filter(x => x.carpeta === k.id).length })),
    sueltas: m
      .filter(x => !x.carpeta)
      .map(({ url, titulo, soloIcono, modo }) => ({ url, titulo, icono: iconoDe(url), soloIcono, modo })),
  };
};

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
        o = p && D.origen(p.url),
        perfil = this.web ? null : P.este(),
        app = 'Ruster' + (perfil ? ` · ${perfil.nombre}` : '');
      this.w.setTitle(
        this.web
          ? p?.titulo || this.web.nombre
          : this.tor
            ? app + ' (Tor)' // Sin decir qué web es: el título lo leen otros programas y sale en la barra del sistema.
            : (p?.titulo || t('comun.nuevaPestana')) +
              ` — ${app}` +
              (this.privada ? ` (${t('barra.privadaTitulo')})` : ''),
      );
      const avance = S.Ventana.avance(this);
      if (avance !== this.avanceVisto) {
        this.avanceVisto = avance;
        this.w.setProgressBar(avance === null ? -1 : avance < 0 ? (process.platform === 'win32' ? 2 : 0) : avance);
      } // En la barra de tareas o el Dock.
      this.w.webContents.send('estado', {
        pestanas: this.pestanas.map(x => ({
          id: x.id,
          titulo: x.titulo || (x.url === INICIO ? t('comun.nuevaPestana') : x.url.replace(/^https?:\/\/(www\.)?/, '')),
          icono: iconoPestana(x, this.privada),
          dibujo: dibujoPestana(x),
          cargando: x.cargando,
          suena: x.suena,
          mudo: x.mudo,
          fijada: x.fijada,
          dormida: !x.vista,
          conClaude: !!x.conClaude,
          grupo: x.grupo,
          par: x.par ? (x !== p && x.par === p?.par ? 've' : 'si') : '',
        })),
        grupos: this.grupos.map(g => (g.claude ? { ...g, estado: this.estadoClaude } : g)),
        tor: this.tor ? T.texto() : null,
        torPais: this.tor ? torPais() : '',
        vpn: this.vpn(),
        perfil: this.emergente ? null : perfil,
        actual: p?.id,
        par: this.par(),
        url: !p || p.url === INICIO ? '' : p.url,
        atras: h?.canGoBack(),
        adelante: h?.canGoForward(),
        cargando: p?.cargando,
        interna: !!p && !o,
        // El candado es de lo que se ve, no de la dirección que se acaba de pedir.
        segura: p?.url.startsWith('https:') && this.llegada(p) && !this.avisada(p),
        // Sin cifrar y de fuera de casa: además del dibujo, se dice con letras.
        abierta: !!p?.url.startsWith('http:') && this.llegada(p) && !esDeCasa(p.url),
        web: this.web && (p?.titulo || this.web.nombre),
        bajar: !this.emergente && S.Ventana.bajable(p?.url || '', false, p),
        flotante: this.emergente ? '' : F.estado(p),
        lectura: J.enLectura(p) ? 'dentro' : p?.articulo ? 'si' : '',
        traducir: this.emergente ? '' : I.estado(p),
        escudo: E.encendido(p?.url || ''),
        quitados: p?.quitados || 0,
        listas: E.avisoListas(),
        luego: this.enLista(p) ? 'si' : this.paraLuego(p) ? 'no' : '',
        favorita: !!p && this.marcada(p.url),
        barra: this.verBarra() ? deLaBarra() : null,
        claude: !!this.claude,
        extensiones: Z.botones(this),
        maximizada: this.w.isMaximized(),
        completa: this.completa,
        entera: this.w.isFullScreen(),
        columna: this.lateral ? this.columna() : null,
        enfocada: this.w.isFocused(),
        bajando: S.abrirDescargas(this).filter(x => x.estado === 'progressing').length,
        avance,
        hecho: this.hecho || 0,
      });
    }
    /// Desde qué país se navega en esta ventana y cómo va, o nada si se sale por la conexión de siempre.
    vpn() {
      if (this.tor) return torPais() ? { pais: torPais(), estado: T.texto() || 'mal' } : null;
      const x = R.ficha();
      return x && { pais: x.nombre, propia: x.propia, estado: x.estado };
    }
    /// ¿Lo que se ve es ya la dirección que se enseña? En la página de error, no. En modo lectura es lo que se sacó de ella.
    llegada(p) {
      const wc = p.vista?.webContents;
      return !!wc && !wc.isDestroyed() && [p.url, deLectura(p.url)].includes(wc.getURL());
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
    /// `en`: la clase de ventana donde se iba a abrir, si no es esta.
    porLista(u, en = this) {
      const x = !this.web && D.datos().mayores === true && D.deLista(u);
      if (!x || (x.modo === 'tor' ? en.tor : en.privada)) return null;
      const n = S.abreComo(u, x.modo);
      n.avisa(x.modo === 'tor' ? t('barra.listaTor') : t('barra.listaIncognito'));
      return n;
    }
    ir(x) {
      if (/^magnet:/i.test(x.trim())) {
        this.cierraPanel();
        return S.Ventana.magnet?.(this, x.trim());
      }
      const u = D.direccion(x, this.tor);
      if (!u || !this.actual) return;
      const supuesta = u.startsWith('https:') && !/^https:/i.test(x.trim()) && D.esDireccion(x) ? u : null;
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
      if (wc.getURL().startsWith('ruster://error/') || J.enLectura(this.actual))
        this.carga(this.actual, this.actual.url);
      else todo ? wc.reloadIgnoringCache() : wc.reload();
    }
    /// Con el inicio tradicional las columnas no se ven: la estrella habla solo de los marcadores.
    tradicional() {
      return D.datos().tipoInicio === 'tradicional';
    }
    marcada(url) {
      const en = C.donde(url);
      return this.tradicional() ? en.includes('marcadores') : en.length > 0;
    }
    /// La estrella: en qué columnas está esta página, para ponerla o quitarla.
    guardar() {
      if (this.abierto?.tipo === 'guardar' || this.abierto?.datos?.estrella) return this.cierraPanel();
      const p = this.actual;
      if (!p || !D.origen(p.url) || this.emergente) return;
      if (this.tradicional()) return this.estrella(p);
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
    /// Las pestañas a las que se puede ir desde aquí: las de las ventanas de la misma clase. Cada privada solo ve las suyas.
    abiertas() {
      return [...ventanas]
        .filter(v => v.privada === this.privada && !v.w.isDestroyed())
        .flatMap(v =>
          v.pestanas.map(p => ({
            id: p.id,
            url: p.url,
            titulo: p.titulo || (p.url === INICIO ? t('comun.nuevaPestana') : p.url),
            icono: iconoPestana(p, this.privada),
            dibujo: S.esInterna(p.url) ? new URL(p.url).hostname : 'globo',
            visto: p.visto,
            actual: v === this && p === this.actual,
            otra: v !== this,
            dormida: !p.vista,
          })),
        );
    }
    /// A una pestaña de cualquiera de esas ventanas, sin cargar nada.
    salta(id) {
      for (const v of ventanas) {
        const p = v.privada === this.privada && v.pestanas.find(x => x.id === id);
        if (!p) continue;
        this.cierraPanel();
        v.elige(p);
        if (v === this) return;
        if (v.w.isMinimized()) v.w.restore();
        return v.w.focus();
      }
    }
    /// La lista de todas, con su buscador. Delante, lo último que se vio.
    listaPestanas() {
      if (this.abierto?.tipo === 'pestanas') return this.cierraPanel();
      this.abre('pestanas', {
        lista: this.abiertas().sort((a, b) => a.actual - b.actual || b.visto - a.visto),
      });
    }
    abreInterna(u) {
      const y = this.pestanas.find(p => p.url.startsWith(u));
      if (y) this.elige(y);
      else if (this.actual?.url === INICIO) this.carga(this.actual, u);
      else this.nueva(u);
    }
  };
