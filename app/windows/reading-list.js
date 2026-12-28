'use strict';
// La lista de lectura desde una ventana: guardar la página que se ve, enseñarla en el panel y abrirla. En las privadas no hay nada de esto.
const E = require('../shield/shield'),
  D = require('../storage/data'),
  J = require('../reading/reader'),
  L = require('../reading/list'),
  R = require('../network/vpn'),
  S = require('./shared'),
  { iconoDe } = require('./favicons'),
  { t } = require('../i18n');

module.exports = Base =>
  class ListaLectura extends Base {
    /// ¿Se puede guardar esta página?
    paraLuego(p) {
      return !this.privada && !this.emergente && !!p && L.vale(p.url);
    }
    enLista(p) {
      return this.paraLuego(p) && !!L.busca(p.url);
    }
    /// Con un clic se guarda. Si ya estaba, se enseña la lista, y desde ahí se quita.
    async leeLuego(p = this.actual) {
      if (!this.paraLuego(p)) return;
      if (this.enLista(p)) return this.listaLectura();
      const url = p.url;
      L.guarda(url, p.titulo);
      S.todas();
      this.cierraPanel(['aviso']);
      this.avisa(t('lecturas.guardada'), { texto: t('lecturas.verLista'), hacer: () => this.listaLectura() });
      const a = await J.saca(p);
      if (!a) return;
      // El texto ya vale; las imágenes, cuando lleguen.
      if (L.guardaArticulo(url, a)) this.pintaLectura();
      try {
        await R.listo();
      } catch {
        return; // Con la VPN caída no se pide nada.
      }
      const con = await L.conFotos(a, (u, signal) =>
        E.decide(u, url, 'image') ? null : this.ses.fetch(u, { signal, credentials: 'omit' }),
      );
      L.guardaArticulo(url, con);
    }
    datosLectura() {
      const l = L.lista().map(({ url, titulo, leida, articulo, minutos }) => ({
          url,
          titulo,
          leida,
          articulo,
          minutos,
          web: D.huesped(url),
          icono: iconoDe(url),
        })),
        p = this.actual;
      return {
        porLeer: l.filter(x => !x.leida),
        leidas: l.filter(x => x.leida),
        esta: this.paraLuego(p) && !this.enLista(p),
      };
    }
    listaLectura() {
      if (this.privada || this.emergente) return;
      if (this.abierto?.tipo === 'lecturas') return this.cierraPanel();
      this.abre('lecturas', this.datosLectura());
    }
    /// La que esté abierta, en cualquier ventana, se pone al día.
    pintaLectura() {
      for (const v of S.ventanas)
        if (v.abierto?.tipo === 'lecturas') {
          v.abierto.datos = v.datosLectura();
          v.muestra();
        }
      S.todas();
    }
    haceLectura({ o, url }) {
      if (this.privada || this.abierto?.tipo !== 'lecturas') return;
      if (o === 'guarda') return this.leeLuego();
      const x = L.busca(url);
      if (!x) return;
      if (o === 'quita') L.quita(x.url);
      if (o === 'leida') L.marca(x.url, !x.leida);
      if (o === 'abre') {
        L.marca(x.url, true);
        this.cierraPanel();
        const a = L.articulo(x.url);
        if (a) J.abre(this, a);
        else if (this.actual?.url === S.INICIO) this.carga(this.actual, x.url);
        else this.nueva(x.url);
      }
      this.pintaLectura();
    }
  };
