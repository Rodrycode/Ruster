'use strict';
// Dormir las pestañas que llevan tiempo sin verse: se cierra su página, y al entrar en ella vuelve al mismo punto con su historial.
const { ipcMain } = require('electron');
const D = require('../storage/data'),
  F = require('./floating-video'),
  S = require('./shared'),
  { dominio } = require('../storage/domain');
/// Minutos que se pueden elegir. 0, nunca.
const TIEMPOS = [0, 30, 120, 720];
/// Las pruebas los recortan.
const mandos = { cada: 60e3, minuto: 60e3, contesta: 1500, captada: wc => !!wc.isBeingCaptured?.() };
/// Tras sonar o usarla Claude se espera un poco: entre canción y canción, o entre orden y orden, sigue en uso.
const RATO = 10 * 60e3;

// Cada marco sabe si tiene algo a medio escribir: inject/typing.js.
const preguntas = new Map(),
  clave = f => `${f.processId} ${f.routingId}`;
let turno = 0;
function pregunta(wc) {
  return new Promise(sigue => {
    const id = ++turno,
      faltan = new Set(),
      principal = clave(wc.mainFrame),
      fin = que => {
        clearTimeout(reloj);
        preguntas.delete(id);
        sigue(que);
      },
      // La página tiene que contestar. Un marco suyo puede no hacerlo: los hay sin guiones.
      reloj = setTimeout(() => fin(faltan.has(principal) ? 'no contesta' : ''), mandos.contesta);
    preguntas.set(id, (f, que) => {
      faltan.delete(clave(f));
      if (que === 'escrito') fin('tiene algo escrito sin enviar');
      else if (que === 'abierta') fin('la ha abierto otra página y depende de ella');
      else if (!faltan.size) fin('');
    });
    for (const f of wc.mainFrame.framesInSubtree) {
      faltan.add(clave(f));
      try {
        f.send('dormir', id);
      } catch {
        faltan.delete(clave(f)); // Se ha ido mientras tanto.
      }
    }
  });
}
ipcMain.on('dormir', (e, x) => {
  if (e.senderFrame && S.deWC.get(e.sender)?.p) preguntas.get(x?.id)?.(e.senderFrame, x.que);
});

const Parte = Base =>
  class Dormir extends Base {
    /// Las webs que el usuario no quiere que se duerman. Las de una privada, solo hasta cerrarla.
    noDuerme(url) {
      const w = dominio(D.huesped(url));
      return !!w && (!!this.despiertas?.has(w) || D.datos().despiertas.includes(w));
    }
    ponDespierta(url, si) {
      const w = dominio(D.huesped(url)),
        d = D.datos();
      if (!w) return;
      this.despiertas ||= new Set();
      if (!si) {
        this.despiertas.delete(w);
        if (!this.privada) d.despiertas = d.despiertas.filter(x => x !== w);
      } else if (this.privada || D.reservada(url)) this.despiertas.add(w);
      else d.despiertas = [...new Set([...d.despiertas, w])].sort();
      D.guardar();
    }
    /// Por qué no se puede dormir, o nada. `ya`: lo ha pedido el usuario, y no hace falta esperar a que lleve un rato quieta.
    desvelo(p, ya) {
      const wc = p.vista?.webContents,
        hace = t => Date.now() - (t || 0) < RATO;
      if (!wc || wc.isDestroyed() || p.durmiendo || this.cerrando) return 'ya se está cerrando';
      if (this.aLaVista().includes(p)) return 'la estás viendo';
      if (!D.origen(wc.getURL()) || !D.origen(p.url)) return 'no es una web';
      if (p.cargando || p.pide) return 'aún está cargando';
      if (p.suena || wc.isCurrentlyAudible() || F.estado(p) === 'flota') return 'está sonando o con un vídeo';
      if (p.capta || mandos.captada(wc)) return 'usa la cámara, el micrófono, la pantalla o un aparato';
      if (this.voz?.p === p) return 'se está leyendo en voz alta';
      if (p.pedidos.length) return 'tiene una pregunta sin contestar';
      if (wc.isDevToolsOpened()) return 'tiene abiertas las herramientas para desarrolladores';
      if (S.Ventana.bajando?.(p)) return 'está bajando algo';
      if (p.enviado) return 'es la respuesta a un formulario y no se podría volver a pedir';
      if (this.noDuerme(p.url)) return 'has elegido que esta web no se duerma';
      const h = wc.navigationHistory;
      // El motor de Windows 7 no sabe recuperar el historial: solo se duermen las que no lo tienen.
      if (!h.restore && (h.canGoBack() || h.canGoForward())) return 'perdería su historial';
      if (ya) return '';
      if (hace(p.sono)) return 'acaba de sonar';
      if (hace(p.deClaude)) return 'la está usando Claude';
      // Dormida no podría avisar de nada.
      if (D.datos().permisos[`${D.origen(p.url)}|notifications`]) return 'te envía avisos';
      return '';
    }
    /// Devuelve por qué no se ha dormido, o nada si ya duerme.
    async duerme(p, ya) {
      const no = this.desvelo(p, ya) || (await pregunta(p.vista.webContents)) || this.desvelo(p, ya); // Mientras contestaba puede haber cambiado.
      if (no) return no;
      const wc = p.vista.webContents,
        h = wc.navigationHistory;
      p.sueno = h.restore ? { entradas: h.getAllEntries(), indice: h.getActiveIndex() } : {};
      if (!h.restore) p.sueno.sitio = await wc.executeJavaScript('[scrollX,scrollY]').catch(() => null);
      if (wc.isDestroyed() || this.desvelo(p, ya)) return 'ha cambiado mientras tanto';
      return new Promise(sigue => {
        p.durmiendo = sigue;
        // Preguntándole, como al cerrarla: si dice que hay cambios sin guardar, se queda.
        wc.close({ waitForBeforeUnload: true });
      });
    }
    /// Al final no: el usuario la cierra, o la página ha pedido quedarse.
    desvela(p, por) {
      const sigue = p.durmiendo;
      p.durmiendo = p.sueno = null;
      sigue?.(por);
    }
    /// Su página ya se ha cerrado. La pestaña sigue igual, con su título y su icono.
    dormida(p) {
      const sigue = p.durmiendo;
      clearTimeout(p.relojIcono);
      clearTimeout(p.relojRota);
      clearTimeout(p.relojQ);
      this.w.contentView.removeChildView(p.vista);
      Object.assign(p, {
        vista: null,
        durmiendo: null,
        suena: false,
        cargando: false,
        videos: null,
        videoDebajo: null,
      });
      sigue('');
      // Se ha entrado en ella justo entonces.
      if (this.aLaVista().includes(p)) this.elige(this.actual);
      else this.pinta();
    }
    silencia(p) {
      p.mudo = !p.mudo;
      p.vista?.webContents.setAudioMuted(p.mudo);
      this.pinta();
    }
    menuDeSueno(p) {
      const web = !!D.origen(p.url);
      return [
        {
          label: p.vista ? 'Dormir ahora' : 'Dormida',
          enabled: !!p.vista && !this.desvelo(p, true),
          click: () => this.duerme(p, true).then(no => no && this.avisa(`No se duerme: ${no}`)),
        },
        {
          label: 'No dormir esta web',
          type: 'checkbox',
          checked: web && this.noDuerme(p.url),
          enabled: web,
          click: () => this.ponDespierta(p.url, !this.noDuerme(p.url)),
        },
      ];
    }
  };
/// Las que llevan más tiempo del elegido sin verse, de una en una.
async function ronda() {
  const m = D.datos().dormir;
  if (!TIEMPOS.includes(m) || !m) return;
  for (const v of [...S.ventanas])
    for (const p of [...v.pestanas]) {
      const t = Date.now();
      if (!p.vista || t - p.visto < m * mandos.minuto || t < p.otraVez || v.w.isDestroyed()) continue;
      let reloj;
      const no = await Promise.race([
        v.duerme(p),
        new Promise(s => (reloj = setTimeout(s, 10e3, 'no acaba de cerrarse'))),
      ]).catch(e => e.message);
      clearTimeout(reloj);
      if (no) p.otraVez = Date.now() + 5 * mandos.minuto;
    }
}
let reloj;
/// Vuelve a empezar la cuenta.
function vigila() {
  clearTimeout(reloj);
  reloj = setTimeout(() => ronda().finally(vigila), mandos.cada);
  reloj.unref?.();
}
vigila();
module.exports = Object.assign(Parte, { TIEMPOS, mandos, ronda, vigila });
