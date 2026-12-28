'use strict';
// Leer en voz alta: lo seleccionado o un artículo entero. La voz la pone el sistema desde una barra de Ruster (ui/voice-bar.js), y en la
// página solo se marca por dónde va. El texto no sale del equipo.
const fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  L = require('../reading/reader'),
  { quitaVista, vistaPropia } = require('./own-view'),
  { t } = require('../i18n');
const RITMOS = [0.75, 1, 1.25, 1.5, 2],
  FRASES = 5000,
  MARCA = '::highlight(ruster-voz) { background-color: #ffd84a; color: #1f1f1f; }';
let marcas;
const enPagina = (p, que) => {
  const wc = L.vivo(p);
  marcas ||= fs.readFileSync(path.join(__dirname, '../reading/marks.js'), 'utf8');
  return wc ? L.dentro(wc, `${marcas}\n__voz.${que}`, 5000) : null;
};
/// Lo que no se puede marcar porque no se llega a su sitio, como lo de un marco: en frases, a ojo.
const enFrases = texto =>
  (texto.replace(/\s+/g, ' ').match(/[^.!?…]{1,240}([.!?…]+|\s|$)|\S{1,240}/g) || [])
    .map(x => x.trim())
    .filter(x => /[\p{L}\p{N}]/u.test(x));

module.exports = Base =>
  class Voz extends Base {
    /// `texto`: lo seleccionado, por si no se encuentra en la página. Sin él, el artículo.
    async leeEnVoz(p, texto) {
      const wc = L.vivo(p);
      if (!wc) return;
      if (!texto && !L.enLectura(p)) {
        p.leeAlAbrir = true; // Empieza cuando la página de lectura esté montada.
        if (!(await L.entra(this, p))) p.leeAlAbrir = false;
        return;
      }
      const u = wc.getURL(),
        x = await enPagina(p, `prepara(${texto ? "'seleccion'" : "'articulo'"})`),
        hay = !!x?.trozos?.length,
        trozos = (hay ? x.trozos.map(String) : enFrases(texto || '')).slice(0, FRASES);
      if (!L.vivo(p) || wc.getURL() !== u || this.w.isDestroyed()) return;
      if (!trozos.length) return this.avisa(t('voz.nada'));
      this.callaVoz();
      const voz = (this.voz = { p, marca: hay, vista: vistaPropia(this, 'voice-bar.html') });
      this.coloca();
      if (hay)
        wc.insertCSS(MARCA).then(
          k => (voz.hoja = k),
          () => {},
        );
      await voz.vista.lista;
      if (this.voz !== voz) return;
      const suya = voz.vista.webContents,
        g = this.ajusteVoz();
      // Chromium solo deja hablar tras un gesto en esa página, y el de verdad ha sido en el menú.
      await suya.executeJavaScript('0', true).catch(() => {});
      if (this.voz === voz)
        suya.send('voz', {
          trozos,
          idioma: String(x?.idioma || '').slice(0, 20),
          ritmo: g.ritmo,
          voces: g.voces,
          ritmos: RITMOS,
        });
    }
    ajusteVoz() {
      const g = (this.privada && this.vozPrivada) || D.datos().voz || {};
      return { ritmo: RITMOS.includes(g.ritmo) ? g.ritmo : 1, voces: g.voces || {} };
    }
    /// Lo que cuenta la barra.
    vozDice(x) {
      const voz = this.voz;
      if (!voz) return;
      if (x?.o === 'va' && voz.marca) enPagina(voz.p, `marca(${x.i | 0})`);
      if (x?.o === 'cierra') this.callaVoz();
      if (x?.o === 'pon') {
        const g = this.ajusteVoz();
        if (RITMOS.includes(x.ritmo)) g.ritmo = x.ritmo;
        if (/^[a-z]{2,3}$/.test(x.idioma) && typeof x.voz === 'string')
          g.voces = { ...g.voces, [x.idioma]: x.voz.slice(0, 200) };
        // De incógnito no se apunta: vale para esa ventana.
        if (this.privada) this.vozPrivada = g;
        else {
          D.datos().voz = g;
          D.guardar();
        }
      }
    }
    callaVoz() {
      const voz = this.voz;
      if (!voz) return;
      this.voz = null;
      const wc = L.vivo(voz.p);
      if (wc && voz.marca) {
        enPagina(voz.p, 'quita()');
        if (voz.hoja) wc.removeInsertedCSS(voz.hoja).catch(() => {});
      }
      quitaVista(this, voz.vista);
      this.coloca();
    }
    colocaVoz(z) {
      if (!this.voz) return;
      this.voz.vista.setVisible(!this.completa);
      this.voz.vista.setBounds({ x: z.x, y: z.y + z.height, width: z.width, height: Voz.ALTO });
    }
    static ALTO = 48;
  };
