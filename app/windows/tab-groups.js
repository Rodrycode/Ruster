'use strict';
// Pestañas fijadas y grupos. Las fijadas van siempre delante, y las de un grupo, siempre seguidas.
const { Menu } = require('electron'),
  { randomUUID } = require('crypto');
const S = require('./shared'),
  { COLORES } = require('../storage/columns'),
  { guardaSesion } = require('./saved-session'),
  { t } = require('../i18n');
const NOMBRE = 40;
const limpio = t =>
  String(t ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NOMBRE);
/// El de Claude, como en Chrome: amarillo, y no está entre los que se eligen.
const AMARILLO = '#f9c440';
const color = x => (COLORES.some(([k]) => k === x) ? x : COLORES[0][0]);

module.exports = Base =>
  class Grupos extends Base {
    /// Pone cada una donde le toca, sin cambiar el orden de lo demás, y olvida los grupos vacíos.
    ordena() {
      const sueltas = this.pestanas.filter(p => !p.fijada),
        l = this.pestanas.filter(p => p.fijada);
      for (const p of sueltas)
        if (!l.includes(p)) l.push(...(p.grupo ? sueltas.filter(x => x.grupo === p.grupo) : [p]));
      this.pestanas = l;
      this.grupos = this.grupos.filter(g => l.some(p => p.grupo === g.id));
    }
    /// Tras cualquier cambio de los de aquí.
    recoloca() {
      this.ordena();
      guardaSesion();
      this.pinta();
    }
    grupoDe(p) {
      return this.grupos.find(g => g.id === p?.grupo);
    }
    /// Las que se ven: las de un grupo plegado, no.
    visibles() {
      return this.pestanas.filter(p => !this.grupoDe(p)?.plegado);
    }
    fija(p, si) {
      const i = this.pestanas.indexOf(p);
      if (i < 0 || !!p.fijada === si) return;
      p.fijada = si;
      p.grupo = null;
      // Al final de las fijadas, o la primera de las demás.
      this.pestanas.splice(i, 1);
      this.pestanas.splice(this.pestanas.filter(x => x.fijada).length, 0, p);
      this.recoloca();
    }
    /// Con `id` vacío, un grupo nuevo, que se abre para ponerle nombre.
    agrupa(p, id) {
      let g = this.grupos.find(x => x.id === id);
      const nuevo = !g;
      if (nuevo) {
        const libre = COLORES.find(([k]) => !this.grupos.some(x => x.color === k)) || COLORES[0];
        g = { id: randomUUID(), nombre: '', color: libre[0], plegado: false };
        this.grupos.push(g);
      }
      p.fijada = false;
      p.grupo = g.id;
      if (!nuevo) {
        // Detrás de las que ya tiene.
        this.pestanas.splice(this.pestanas.indexOf(p), 1);
        const i = this.pestanas.findLastIndex(x => x.grupo === g.id);
        this.pestanas.splice(i + 1, 0, p);
        if (p === this.actual) g.plegado = false;
      }
      this.recoloca();
      if (nuevo) this.editaGrupo(g.id);
    }
    /// La pestaña en la que trabaja Claude, a su grupo. Las fijadas y las que ya están en otro se quedan donde el usuario las puso.
    agrupaConClaude(p) {
      if (p.fijada || p.grupo) return;
      const g = this.grupos.find(x => x.claude);
      if (g) return this.agrupa(p, g.id);
      p.grupo = randomUUID();
      this.grupos.push({ id: p.grupo, nombre: 'Claude', color: AMARILLO, plegado: false, claude: true });
      this.recoloca();
    }
    /// Fuera de su grupo, justo detrás.
    desagrupa(p) {
      const { grupo } = p;
      if (!grupo) return;
      p.grupo = null;
      this.pestanas.splice(this.pestanas.indexOf(p), 1);
      const i = this.pestanas.findLastIndex(x => x.grupo === grupo);
      this.pestanas.splice(i < 0 ? this.pestanas.length : i + 1, 0, p);
      this.recoloca();
    }
    pliega(id) {
      const g = this.grupos.find(x => x.id === id);
      if (!g) return;
      g.plegado = !g.plegado;
      // La que se está viendo no puede quedar escondida: se pasa a la más cercana.
      if (g.plegado && this.actual?.grupo === id) {
        const n = this.pestanas.indexOf(this.actual),
          l = this.visibles(),
          otra = l.find(p => this.pestanas.indexOf(p) > n) || l.at(-1);
        otra ? this.elige(otra) : this.nueva();
      } else if (g.plegado && this.otraDe(this.actual)?.grupo === id) this.separa(this.actual);
      guardaSesion();
      this.pinta();
    }
    editaGrupo(id) {
      const g = this.grupos.find(x => x.id === id);
      if (g) this.abre('grupo', { id, nombre: g.nombre, color: g.color, colores: COLORES });
    }
    cambiaGrupo({ id, nombre, color: k }) {
      const g = this.grupos.find(x => x.id === id);
      if (!g) return;
      if (nombre !== undefined) g.nombre = limpio(nombre);
      if (k !== undefined && k !== g.color) g.color = color(k);
      guardaSesion();
      this.pinta();
    }
    /// Todas sus pestañas, con las páginas vivas.
    llevaGrupo(id, otra) {
      const g = this.grupos.find(x => x.id === id);
      if (!g || otra.privada !== this.privada) return;
      const suyas = this.pestanas.filter(p => p.grupo === id),
        actual = suyas.includes(this.actual) ? this.actual : suyas[0],
        queda = this.pestanas.filter(p => p.grupo !== id),
        pares = suyas.map(p => p.par).filter(x => x?.l.every(p => suyas.includes(p)));
      // Antes se deja de ver: si no, al irse una se elegiría la siguiente, y se cargarían todas.
      if (suyas.includes(this.actual) && queda.length) this.elige(queda[0]);
      otra.grupos.push({ ...g, plegado: false });
      for (const p of suyas) this.lleva(p, otra, id);
      for (const x of pares) for (const p of x.l) p.par = x;
      otra.elige(actual);
      otra.recoloca();
      if (!this.w.isDestroyed()) this.recoloca();
    }
    /// Lo que añade a su menú cada pestaña.
    menuDeGrupos(p) {
      const g = this.grupoDe(p),
        otros = this.grupos.filter(x => x !== g);
      return [
        { label: p.fijada ? t('comun.soltar') : t('comun.fijar'), click: () => this.fija(p, !p.fijada) },
        ...(otros.length
          ? [
              {
                label: t('grupos.anadir'),
                submenu: [
                  { label: t('grupos.nuevo'), click: () => this.agrupa(p) },
                  { type: 'separator' },
                  ...otros.map(x => ({ label: this.nombreDe(x), click: () => this.agrupa(p, x.id) })),
                ],
              },
            ]
          : [{ label: t('grupos.anadirNuevo'), click: () => this.agrupa(p) }]),
        ...(g ? [{ label: t('grupos.sacar'), click: () => this.desagrupa(p) }] : []),
      ];
    }
    nombreDe(g) {
      const n = this.pestanas.filter(p => p.grupo === g.id).length;
      return (g.nombre || t('grupos.sinNombre')).replace(/&/g, '&&') + ` (${n})`;
    }
    menuGrupo(id) {
      const g = this.grupos.find(x => x.id === id);
      if (!g) return;
      const suyas = () => this.pestanas.filter(p => p.grupo === id);
      Menu.buildFromTemplate([
        { label: g.plegado ? t('grupos.desplegar') : t('grupos.plegar'), click: () => this.pliega(id) },
        { label: t('grupos.cambiar'), click: () => this.editaGrupo(id) },
        {
          label: t('grupos.nuevaPestana'),
          click: () => {
            g.plegado = false;
            this.nueva(undefined, { tras: suyas().at(-1) });
          },
        },
        {
          label: t('grupos.moverVentana'),
          enabled: suyas().length < this.pestanas.length,
          click: () => this.llevaGrupo(id, new S.Ventana({ privada: this.privada })),
        },
        { type: 'separator' },
        {
          label: t('grupos.soltarPestanas'),
          click: () => {
            for (const p of suyas()) p.grupo = null;
            this.recoloca();
          },
        },
        { label: t('grupos.cerrar'), click: () => suyas().forEach(p => this.cierra(p)) },
      ]).popup({ window: this.w });
    }
  };
