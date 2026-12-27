'use strict';
// Dos webs a la vez, una al lado de la otra. Son dos pestañas normales que se ven juntas al elegir cualquiera de las dos.
// La activa es siempre `actual`: de ella son la barra, el candado, el escudo, los permisos y Claude. La otra solo se ve.
// El rótulo de cada una, su marco y el separador los dibuja la barra, fuera de las páginas: ninguna puede taparlos ni imitarlos ahí.
const { ipcMain } = require('electron'),
  { randomUUID } = require('crypto');
const D = require('../storage/data'),
  S = require('./shared'),
  { guardaSesion } = require('./saved-session'),
  { t } = require('../i18n');
const { deWC, esInterna } = S;
/// En píxeles: el rótulo, el marco, el separador y lo menos que puede medir cada una.
const ROTULO = 28,
  MARCO = 2,
  SEPARA = 8,
  MINIMO = 220;
const parteDe = n => (Number.isFinite(+n) ? Math.min(0.85, Math.max(0.15, +n)) : 0.5);

/// Dónde va cada mitad en `z`, o nada si no caben las dos.
function reparte(z, parte) {
  const w = z.width - SEPARA;
  if (w < MINIMO * 2) return null;
  const a = Math.round(Math.min(w - MINIMO, Math.max(MINIMO, w * parteDe(parte))));
  return [
    { x: z.x, y: z.y, width: a, height: z.height },
    { x: z.x + a + SEPARA, y: z.y, width: w - a, height: z.height },
  ];
}
const dentro = c => ({
  x: c.x + MARCO,
  y: c.y + ROTULO,
  width: Math.max(1, c.width - MARCO * 2),
  height: Math.max(1, c.height - ROTULO - MARCO),
});
/// De quién es lo que se ve: la dirección que ha llegado, no la que se acaba de pedir.
function quien(p) {
  const wc = p.vista?.webContents,
    u = wc && !wc.isDestroyed() ? wc.getURL() : '';
  if (!u || u === 'about:blank') return { sitio: t('alLado.enBlanco') };
  if (esInterna(u)) return { sitio: 'Ruster' };
  const h = D.huesped(u);
  if (!h || !/^https?:/.test(u)) return { sitio: u.slice(0, 80) };
  return { sitio: h, insegura: !u.startsWith('https:') || S.Ventana.confiadas.has(h) };
}

const Parte = Base =>
  class ALaVez extends Base {
    /// Las pestañas que se están viendo: una, o las dos si caben.
    aLaVista() {
      const p = this.actual;
      return !p ? [] : this.mitades() ? p.par.l : [p];
    }
    mitades() {
      return this.actual?.par && !this.completa ? reparte(this.zona(), this.actual.par.parte) : null;
    }
    /// Dónde va la página de una de las que se ven.
    sitioDe(p) {
      const m = this.mitades(),
        i = m ? p.par?.l.indexOf(p) : -1;
      return i >= 0 && p.par === this.actual.par ? dentro(m[i]) : this.zona();
    }
    /// Pone a la vista las que toca, cada una en su sitio, y esconde las demás.
    enPantalla() {
      const l = this.aLaVista();
      for (const p of this.pestanas) {
        if (l.includes(p)) this.despierta(p);
        if (!p.vista) continue;
        const si = l.includes(p);
        if (si) p.vista.setBounds(this.sitioDe(p));
        if (p.viendo === si) continue;
        if (p.viendo) p.visto = Date.now();
        p.viendo = si;
        p.vista.setVisible(si);
      }
    }
    otraDe(p) {
      return p?.par?.l.find(x => x !== p) || null;
    }
    /// `p`, a la derecha de la que se está viendo, que sigue siendo la activa.
    alLado(p) {
      const a = this.actual;
      if (!p || !a || a === p || this.emergente) return;
      this.separa(a);
      this.separa(p);
      a.par = p.par = { id: randomUUID(), l: [a, p], parte: 0.5 };
      const g = this.grupoDe(p);
      if (g) g.plegado = false;
      // Sus pestañas, juntas también, si no es sacarla de su grupo.
      if (!!a.fijada === !!p.fijada && a.grupo === p.grupo) {
        const i = this.pestanas.indexOf(a),
          j = this.pestanas.indexOf(p);
        this.mueve(p, i < j ? i + 1 : i, p.grupo);
      }
      this.junta();
      if (!this.mitades()) this.avisa(t('alLado.noCaben'));
    }
    separa(p) {
      if (!p?.par) return;
      for (const x of p.par.l) x.par = null;
      if (!this.w.isDestroyed()) this.junta();
    }
    cambiaLado(p) {
      if (!p.par) return;
      p.par.l.reverse();
      p.par.parte = 1 - p.par.parte;
      this.junta();
    }
    /// `fin`: se ha soltado el separador, y se guarda.
    parte({ parte, fin } = {}) {
      const x = this.actual?.par;
      if (!x) return;
      x.parte = parteDe(parte);
      this.coloca();
      this.pinta();
      if (fin) guardaSesion();
    }
    junta() {
      this.coloca();
      guardaSesion();
      this.pinta();
    }
    /// El usuario ha pulsado en la otra: pasa a ser la activa. El foco ya lo tiene donde ha pulsado.
    toca(p) {
      if (this.actual !== p && this.aLaVista().includes(p)) this.elige(p, { foco: false });
    }
    /// Lo que solo puede venir de la activa. Si lo hace la otra sin que nadie la haya tocado, el teclado vuelve a la activa.
    vigilaFoco(p) {
      const wc = p.vista.webContents,
        ajena = () => {
          const v = deWC.get(wc)?.v;
          return v && !v.w.isDestroyed() && v.actual !== p && v.aLaVista().includes(p) ? v : null;
        };
      wc.on('input-event', (_, i) => {
        if (/^(mouseDown|gestureTap|touchStart)$/.test(i.type)) ajena()?.toca(p);
      });
      wc.on('focus', () => {
        // El toque puede llegar un poco después que el foco.
        if (ajena())
          setTimeout(() => {
            if (!wc.isDestroyed() && wc.isFocused()) ajena()?.wc?.focus();
          }, 150);
      });
      wc.on('before-input-event', (e, i) => {
        const v = ajena();
        if (!v) return;
        e.preventDefault();
        if (i.type === 'keyDown') v.wc?.focus();
      });
      // Un «alert» no dice de qué web es: antes de enseñarlo, la barra pasa a ser la de quien pregunta.
      wc.prependListener('-run-dialog', () => ajena()?.elige(p));
    }
    /// Lo que dibuja la barra.
    par() {
      const m = this.mitades();
      if (!m) return null;
      const { l, parte } = this.actual.par,
        [a, b] = m;
      return {
        x: a.x,
        y: a.y,
        w: b.x + b.width - a.x,
        h: a.height,
        a: a.width,
        parte,
        min: MINIMO,
        l: l.map(p => ({
          id: p.id,
          activa: p === this.actual,
          pregunta: p !== this.actual && !!p.pedidos.length,
          titulo: p.titulo,
          ...quien(p),
        })),
      };
    }
    menuDeLado(p) {
      if (this.emergente) return [];
      if (p.par)
        return [
          { label: t('alLado.dejar'), click: () => this.separa(p) },
          { label: t('alLado.cambiar'), click: () => this.cambiaLado(p) },
        ];
      if (p !== this.actual) return [{ label: t('alLado.ver'), click: () => this.alLado(p) }];
      return [
        {
          label: t('alLado.verOtra'),
          click: () => {
            const n = this.nueva(undefined, { delante: false, tras: p });
            this.alLado(n);
            this.elige(n);
          },
        },
      ];
    }
  };
/// Un clic de verdad en cualquier marco de la página (inject/preload.js).
ipcMain.on('toca', e => {
  const y = deWC.get(e.sender);
  if (y?.p && !y.v.w.isDestroyed()) y.v.toca(y.p);
});
/// Las parejas de una sesión guardada. Una sin su otra mitad se queda sola.
function empareja(guardadas, pestanas) {
  const m = new Map();
  guardadas.forEach((x, i) => {
    if (x.par?.id && pestanas[i])
      m.set(x.par.id, [...(m.get(x.par.id) || []), [x.par.lado ? 1 : 0, pestanas[i], x.par.parte]]);
  });
  for (const [id, l] of m) {
    if (l.length !== 2 || l[0][0] === l[1][0]) continue;
    l.sort((a, b) => a[0] - b[0]);
    const par = { id, l: l.map(x => x[1]), parte: parteDe(l[0][2]) };
    for (const p of par.l) p.par = par;
  }
}
module.exports = Object.assign(Parte, { reparte, empareja, parteDe });
