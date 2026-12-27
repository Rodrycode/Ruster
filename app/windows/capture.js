'use strict';
// Capturar la página: lo que se ve, un trozo o entera. Lo de Ruster va en otras vistas, y por eso no sale en la imagen.
const { dialog, nativeImage, shell } = require('electron'),
  fs = require('fs'),
  path = require('path');
const K = require('../storage/clipboard'),
  S = require('./shared'),
  { entera } = require('../capture/full-page'),
  { medidas } = require('../capture/png'),
  { quitaVista, vistaPropia } = require('./own-view'),
  { t } = require('../i18n');
const FALTA = {
  larga: t('captura.larga'),
  dentro: t('captura.dentro'),
};
/// Con todos los puntos de la pantalla.
const png = i => i.toPNG({ scaleFactor: Math.max(1, ...(i.getScaleFactors?.() || [])) });
/// Para enseñarla: la primera, pequeña y desde arriba.
function muestra(b) {
  const i = nativeImage.createFromBuffer(b),
    { width, height } = i.getSize(),
    alto = Math.min(height, Math.round(width * 0.7));
  const m = i.crop({ x: 0, y: 0, width, height: alto }).resize({ width: Math.min(width, 640) });
  return { src: m.toDataURL(), ...m.getSize() };
}
module.exports = Base =>
  class Captura extends Base {
    capturar() {
      if (this.abierto?.tipo === 'captura') return this.cierraPanel();
      if (this.wc) this.abre('captura', { paso: 'elige' });
    }
    async haceCaptura(que) {
      const wc = this.wc;
      if (!wc || this.abierto?.tipo !== 'captura' || !['visible', 'trozo', 'entera'].includes(que)) return;
      this.sueltaCaptura();
      if (que === 'trozo') return this.eligeTrozo(wc);
      const c = (this.captura = { para: new AbortController(), nombre: this.nombre('') });
      const sigue = () => this.captura === c && !this.w.isDestroyed();
      try {
        let r;
        if (que === 'visible') r = { imagenes: [png(await wc.capturePage())], falta: '' };
        else {
          this.abre('captura', { paso: 'marcha' });
          r = await entera(wc, { para: c.para.signal, avanza: n => sigue() && this.alPanel({ avance: n }) });
        }
        if (sigue()) this.ensenaCaptura(c, r);
      } catch (e) {
        if (!sigue()) return;
        console.error('Captura:', e.message);
        this.abre('captura', { paso: 'mal' });
      }
    }
    ensenaCaptura(c, { imagenes, falta }) {
      if (!imagenes[0]?.length) return this.abre('captura', { paso: 'mal' });
      c.imagenes = imagenes;
      const m = imagenes.map(medidas),
        alto = m.reduce((n, x) => n + x.alto, 0);
      this.abre('captura', {
        paso: 'hecha',
        foto: muestra(imagenes[0]),
        cuantas: imagenes.length,
        medidas: `${m[0].ancho} × ${alto}`,
        falta: FALTA[falta] || '',
      });
    }
    /// Una capa encima de la página para marcar el trozo con el ratón.
    eligeTrozo(wc) {
      this.cierraPanel();
      this.recorte = { wc, vista: vistaPropia(this, 'capture-area.html') };
      this.coloca();
      this.recorte.vista.webContents.focus();
    }
    async recorta(x) {
      const r = this.recorte;
      this.quitaRecorte();
      this.wc?.focus();
      if (!r || !x || r.wc.isDestroyed() || r.wc !== this.wc) return;
      const n = k => Math.max(0, Math.round(+x[k] || 0)),
        z = this.sitioDe(this.actual),
        width = Math.min(n('w'), z.width - n('x')),
        height = Math.min(n('h'), z.height - n('y'));
      if (!(width > 0 && height > 0)) return;
      const c = (this.captura = { para: new AbortController(), nombre: this.nombre('') }),
        i = await r.wc.capturePage({ x: n('x'), y: n('y'), width, height }).catch(() => null);
      if (this.captura !== c || this.w.isDestroyed()) return;
      this.ensenaCaptura(c, { imagenes: i && !i.isEmpty() ? [png(i)] : [], falta: '' });
    }
    quitaRecorte() {
      const r = this.recorte;
      this.recorte = null;
      quitaVista(this, r?.vista);
    }
    /// Se ha cerrado el panel o se ha cambiado de pestaña: se deja a medias y no queda nada en la memoria.
    sueltaCaptura() {
      this.quitaRecorte();
      this.captura?.para.abort();
      this.captura = null;
    }
    async copiaCaptura() {
      const l = this.captura?.imagenes;
      if (l?.length !== 1) return;
      const si = await K.imagen(nativeImage.createFromBuffer(l[0]));
      this.cierraPanel(['captura']);
      this.avisa(si ? t('captura.copiada') : t('captura.noCopiada'));
    }
    async guardaCaptura() {
      const c = this.captura;
      if (!c?.imagenes) return;
      const r = await dialog.showSaveDialog(this.w, {
        defaultPath: path.join(S.Ventana.carpetaDescargas(this.privada), c.nombre + '.png'),
        filters: [{ name: t('captura.imagen'), extensions: ['png'] }],
      });
      if (!r.filePath) return;
      try {
        // Las demás, al lado y con su número, sin pisar nada que hubiera.
        const base = r.filePath.replace(/\.png$/i, ''),
          varias = c.imagenes.length > 1;
        for (const [i, b] of c.imagenes.entries()) {
          let f = varias ? `${base} ${i + 1}.png` : r.filePath;
          for (let n = 2; varias && fs.existsSync(f); n++) f = `${base} ${i + 1} (${n}).png`;
          await fs.promises.writeFile(f, b);
          if (!i) c.primera = f;
        }
        this.cierraPanel(['captura']);
        this.avisa(varias ? t('captura.guardadaEnVarias', { n: c.imagenes.length }) : t('captura.guardada'), {
          texto: t('comun.abrir'),
          hacer: () => shell.openPath(c.primera),
        });
      } catch {
        this.cierraPanel(['captura']);
        this.avisa(t('captura.noGuardada'));
      }
    }
    colocaRecorte() {
      this.recorte?.vista.setBounds(this.sitioDe(this.actual));
    }
  };
