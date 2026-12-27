'use strict';
// La barra de marcadores: sus menús, abrir varios a la vez, cortar y pegar, y los cuadros para editarlos.
const { Menu, dialog, nativeImage } = require('electron');
const C = require('../storage/columns'),
  D = require('../storage/data'),
  K = require('../storage/clipboard'),
  S = require('./shared'),
  { iconoDe, traeIconos } = require('./favicons');
/// De menos a más protegida.
const CLASES = ['', 'incognito', 'tor'],
  COMO = { incognito: 'Se abre de incógnito', tor: 'Se abre con Tor' };
/// Lo cortado sigue en su sitio hasta que se pega.
let cortado = '';
const SEP = { type: 'separator' },
  corto = (t, n = 48) => (t.length > n ? t.slice(0, n - 1) + '…' : t).replace(/&/g, '&&'),
  dentro = id => C.marcadores().filter(x => (x.carpeta || '') === id),
  /// Lo copiado, si es una dirección.
  copiado = async () => {
    const t = (await K.lee()).trim();
    return D.origen(t) && !/\s/.test(t) ? t : '';
  };
/// Escrita a mano, con https:// o sin él. Una búsqueda no vale.
const direccion = t => {
  const s = String(t ?? '').trim(),
    u = D.direccion(s);
  return s && C.vale(u) && u !== D.busca(s) ? u : '';
};
/// En los menús del sistema solo entran iconos de mapa de bits.
const dibujo = url => {
  const d = iconoDe(url),
    im = d && !d.startsWith('data:image/svg') ? nativeImage.createFromDataURL(d) : null;
  return im && !im.isEmpty() ? { icon: im.resize({ width: 16, height: 16 }) } : {};
};

module.exports = Base =>
  class Marcadores extends Base {
    saca(m, p) {
      if (this.w.isDestroyed()) return;
      Menu.buildFromTemplate(m).popup({ window: this.w, ...(p ? { x: Math.round(p.x), y: Math.round(p.y) } : {}) });
    }
    /// En qué clase de ventana le toca abrirse: lo más protegido entre esta, lo que diga el marcador y la lista de Acceso privado.
    claseDe(url, modo = C.modoDe(url), base = this.tor ? 'tor' : this.privada ? 'incognito' : '') {
      const l = D.datos().mayores === true ? D.deLista(url)?.modo : '';
      return CLASES[Math.max(...[base, modo, l].map(x => CLASES.indexOf(x || '')))];
    }
    /// Un marcador, pulsado donde sea: en la barra, en una carpeta, en `»` o en la columna del inicio. `donde`: «aqui», «pestana» o «ventana».
    abreMarcador(url, donde = 'aqui') {
      const suya = this.tor ? 'tor' : this.privada ? 'incognito' : '',
        c = this.claseDe(url);
      if (c !== suya) {
        const lista = this.porLista(url);
        if (lista) return lista;
        this.cierraPanel();
        const v = S.abreComo(url, c);
        v.avisa(c === 'tor' ? 'Se abre con Tor: así está el marcador' : 'Se abre de incógnito: así está el marcador');
        return v;
      }
      if (donde === 'ventana') return new S.Ventana({ privada: this.privada }).nueva(url);
      if (donde === 'pestana') return this.nueva(url, { delante: false, tras: this.actual });
      return this.ir(url);
    }
    /// Pedido expresamente en una pestaña de aquí: no cuenta lo que diga el marcador. La lista de Acceso privado, sí.
    enPestana(url) {
      return this.porLista(url) || this.nueva(url);
    }
    /// `donde`: «aqui», «ventana» o «privada». Se carga la primera y las demás esperan dormidas, como al recuperar la sesión.
    async abreTodos(l, donde) {
      if (l.length > 15) {
        const { response } = await dialog.showMessageBox(this.w, {
          message: `¿Abrir ${l.length} pestañas?`,
          buttons: ['Abrir', 'Cancelar'],
          defaultId: 0,
          cancelId: 1,
        });
        if (response || this.w.isDestroyed()) return;
      }
      // Cada uno en la clase de ventana que le toca, y una sola ventana por clase.
      const suya = this.tor ? 'tor' : this.privada ? 'incognito' : '',
        base = donde === 'privada' && !suya ? 'incognito' : suya;
      for (const clase of CLASES) {
        const van = l.filter(x => this.claseDe(x.url, x.modo, base) === clase);
        if (!van.length) continue;
        const otra = clase !== suya,
          v = otra ? S.abreComo(van[0].url, clase) : donde === 'aqui' ? this : new S.Ventana({ privada: this.privada });
        van.forEach((x, i) => {
          if (i || !otra) v.nueva(x.url, { delante: !i, dormida: !!i, titulo: x.titulo });
        });
      }
    }
    abrirTodos(l) {
      const n = l.length,
        o = (label, donde) => ({ label, enabled: n > 0, click: () => this.abreTodos(l, donde) });
      return [
        o(`Abrir todos (${n})`, 'aqui'),
        o(`Abrir todos (${n}) en una ventana nueva`, 'ventana'),
        ...(this.privada ? [] : [o(`Abrir todos (${n}) en una ventana privada`, 'privada')]),
      ];
    }
    /// Lo que está en todos los menús de la barra. `carpeta`: dónde se añade.
    comunes(carpeta = '') {
      return [
        { label: 'Añadir página…', click: () => this.editaMarcador({ carpeta }) },
        { label: 'Añadir carpeta…', click: () => this.abre('carpeta', { nombre: '' }) },
        SEP,
        { label: 'Administrar marcadores', click: () => this.abreInterna('ruster://favoritos/') },
        {
          label: 'Mostrar la barra de marcadores',
          type: 'checkbox',
          checked: !!D.datos().barra,
          click: () => this.cambiaBarra(),
        },
      ];
    }
    /// `hay`: si al abrir el menú había una dirección copiada. Al pulsar se vuelve a mirar, por si ha cambiado.
    pegar(hay, sitio) {
      return {
        label: 'Pegar',
        enabled: hay,
        click: async () => {
          const url = await copiado();
          if (!url) return;
          C.pon({ url, a: 'marcadores', antes: null, ...sitio });
          if (cortado === url) cortado = '';
          else if (!iconoDe(url)) traeIconos(true);
        },
      };
    }
    async menuBarra() {
      const hay = !!(await copiado());
      this.saca([...this.abrirTodos(dentro('')), SEP, this.pegar(hay, { carpeta: '' }), SEP, ...this.comunes()]);
    }
    async menuFavorito(url) {
      const hay = !!(await copiado());
      const x = C.marcadores().find(f => f.url === url);
      if (!x) return;
      const l = dentro(x.carpeta || ''),
        i = l.findIndex(f => f.url === url),
        /// Delante del que esté en ese sitio; pasado el último, al final.
        mueve = n => C.pon({ url, a: 'marcadores', antes: l[n]?.url ?? null }),
        copia = () => K.escribe(url);
      this.saca([
        { label: 'Abrir en una pestaña nueva', click: () => this.enPestana(url) },
        {
          label: 'Abrir en una ventana nueva',
          click: () => this.porLista(url) || new S.Ventana({ privada: this.privada }).nueva(url),
        },
        ...(this.privada
          ? []
          : [
              {
                label: 'Abrir en una ventana privada',
                click: () => this.porLista(url, { privada: true }) || S.privada(url),
              },
            ]),
        SEP,
        { label: 'Editar…', click: () => this.editaMarcador(x) },
        {
          label: 'Mover a',
          submenu: [
            ...[{ id: '', nombre: 'La barra' }, ...C.carpetas()].map(k => ({
              label: corto(k.nombre),
              type: 'radio',
              checked: k.id === (x.carpeta || ''),
              click: () => C.pon({ url, a: 'marcadores', antes: null, carpeta: k.id }),
            })),
          ],
        },
        { label: 'Mover a la izquierda', enabled: i > 0, click: () => mueve(i - 1) },
        { label: 'Mover a la derecha', enabled: i < l.length - 1, click: () => mueve(i + 2) },
        SEP,
        {
          label: 'Cortar',
          click: () => {
            copia();
            cortado = url;
          },
        },
        { label: 'Copiar', click: copia },
        this.pegar(hay, { antes: url, carpeta: x.carpeta || '' }),
        SEP,
        { label: 'Quitar', click: () => C.quita(url, 'marcadores') },
        SEP,
        ...this.comunes(x.carpeta),
      ]);
    }
    async menuCarpeta(id) {
      const hay = !!(await copiado());
      const l = C.carpetas(),
        i = l.findIndex(k => k.id === id);
      if (i < 0) return;
      this.saca([
        ...this.abrirTodos(dentro(id)),
        SEP,
        { label: 'Cambiar nombre…', click: () => this.abre('carpeta', l[i]) },
        { label: 'Mover a la izquierda', enabled: i > 0, click: () => C.mueveCarpeta(id, l[i - 1].id) },
        { label: 'Mover a la derecha', enabled: i < l.length - 1, click: () => C.mueveCarpeta(id, l[i + 2]?.id) },
        SEP,
        this.pegar(hay, { carpeta: id }),
        SEP,
        { label: 'Quitar', click: () => this.quitaCarpeta(id) },
        SEP,
        ...this.comunes(id),
      ]);
    }
    /// Los marcadores de una lista, para elegir uno. Con `Ctrl` o `⌘`, en otra pestaña.
    listaDe(l) {
      return l.map(x => ({
        label: corto(x.titulo),
        toolTip: x.url + (x.modo ? '\n' + COMO[x.modo] : ''),
        ...dibujo(x.url),
        click: (_, w, e) => this.abreMarcador(x.url, e?.ctrlKey || e?.metaKey ? 'pestana' : 'aqui'),
      }));
    }
    abreCarpeta({ id, x, y }) {
      const l = dentro(id);
      this.saca(l.length ? [...this.listaDe(l), SEP, this.abrirTodos(l)[0]] : [{ label: '(vacía)', enabled: false }], {
        x,
        y,
      });
    }
    /// Los que no caben en la barra: las últimas `n` cosas de ella.
    abreResto({ n, x, y }) {
      const todo = [
        ...C.carpetas().map(k => {
          const l = dentro(k.id);
          return {
            label: corto(k.nombre),
            submenu: l.length ? this.listaDe(l) : [{ label: '(vacía)', enabled: false }],
          };
        }),
        ...this.listaDe(dentro('')),
      ];
      if (n > 0) this.saca(todo.slice(-n), { x, y });
    }
    /// Devuelve si se ha quitado. Con algo dentro, pregunta qué hacer con ello.
    async quitaCarpeta(id) {
      const n = dentro(id).length;
      if (!n) return C.quitaCarpeta(id);
      const { response } = await dialog.showMessageBox(this.w, {
        message: `La carpeta tiene ${n === 1 ? 'un marcador' : n + ' marcadores'}`,
        detail: '¿Qué hacemos con lo que lleva dentro?',
        buttons: ['Dejarlo suelto', 'Quitarlo también', 'Cancelar'],
        defaultId: 0,
        cancelId: 2,
      });
      return response === 2 ? false : C.quitaCarpeta(id, response === 1);
    }
    /// El cuadro de un marcador. Sin `url` es para añadir, y viene relleno con la página que se está viendo.
    /// `estrella`: ya está guardado, y se ofrece quitarlo.
    editaMarcador({ url = '', titulo = '', carpeta = '', soloIcono = false, modo = '' }, estrella) {
      const p = this.actual,
        esta = !url && D.origen(p?.url || '') ? p : null;
      this.abre('marcador', {
        de: url,
        url: url || esta?.url || '',
        titulo: soloIcono ? '' : titulo || esta?.titulo || '',
        // El de la página, para no perderlo si la casilla se deja vacía.
        nombre: titulo || esta?.titulo || '',
        modo,
        estrella: !!estrella,
        carpeta,
        carpetas: C.carpetas(),
      });
    }
    /// Con el inicio tradicional: se guarda al pulsar, y sale su cuadro por si se quiere cambiar algo.
    estrella({ url, titulo }) {
      const busca = () => C.marcadores().find(f => f.url === url);
      if (!busca()) {
        C.pon({ url, titulo, a: 'marcadores' });
        if (!iconoDe(url)) traeIconos(true);
      }
      const x = busca();
      if (x) this.editaMarcador(x, true);
    }
    quitaEstrella() {
      const d = this.abierto?.datos;
      if (!d?.estrella) return;
      this.cierraPanel();
      C.quita(d.de, 'marcadores');
    }
    guardaMarcador({ titulo, url, carpeta, modo }) {
      const a = this.abierto;
      if (a?.tipo !== 'marcador') return;
      const u = direccion(url);
      if (!u)
        return this.abre('marcador', { ...a.datos, titulo, url, carpeta, modo, mal: 'Eso no es una dirección web' });
      this.cierraPanel();
      // Sin nombre no se pierde el que tenía: solo deja de verse en la barra.
      const soloIcono = !String(titulo ?? '').trim();
      if (a.datos.de) C.editaMarcador(a.datos.de, { titulo, url: u, carpeta, modo, soloIcono });
      else {
        C.pon({
          url: u,
          titulo: titulo || (u === a.datos.url ? a.datos.nombre : ''),
          a: 'marcadores',
          carpeta,
          modo,
          soloIcono,
        });
        C.editaMarcador(u, { titulo });
      }
      if (!iconoDe(u)) traeIconos(true);
    }
    guardaCarpeta(nombre) {
      const a = this.abierto;
      if (a?.tipo !== 'carpeta' || !String(nombre).trim()) return;
      this.cierraPanel();
      a.datos.id ? C.nombraCarpeta(a.datos.id, nombre) : C.creaCarpeta(nombre);
    }
    /// Lo soltado en la barra: uno de sus marcadores, un enlace de una página o una carpeta.
    sueltaEnBarra({ url, titulo, antes, carpeta, mueve }) {
      if (mueve) return C.mueveCarpeta(mueve, antes);
      if (!D.origen(url) && !C.donde(url).length) return;
      C.pon({ url, titulo, a: 'marcadores', antes: antes ?? null, carpeta: carpeta || '' });
      if (!iconoDe(url)) traeIconos(true);
    }
  };
