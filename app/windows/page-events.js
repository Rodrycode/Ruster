'use strict';
// Lo que avisa cada página: que cambia de dirección, de título o de icono, que falla, que abre ventanas o que pide pantalla completa.
const { dialog } = require('electron');
const D = require('../storage/data'),
  L = require('../network/learned-sites'),
  N = require('../network/vpn-refused'),
  H = require('../shield/phishing'),
  R = require('../network/vpn'),
  P = require('../network/proxy'),
  T = require('../network/tor'),
  S = require('./shared'),
  { icono } = require('./favicons'),
  { dominio } = require('../storage/domain'),
  { guardaSesion } = require('./saved-session');
const { deWC, esInterna } = S;
const F = require('./floating-video');
const SAL = 'document.fullscreenElement&&document.exitFullscreen()',
  // Puede avisar antes de que la página lo sepa. Negárselo no vale: Chromium no le contesta, y ya no podría pedirlo más.
  SAL_YA = `${SAL}||addEventListener('fullscreenchange',()=>${SAL},{once:true});0`;

/// La dirección de lo que se ve. La página de error lleva dentro la que ha fallado, y solo vale si es de una web: lo demás («javascript:»)
/// se ejecutaría con los permisos de las páginas de Ruster al pulsar «Reintentar».
const asentada = u => {
  if (!u.startsWith('ruster://error/')) return u;
  const x = new URL(u).searchParams.get('u') || '';
  return D.origen(x) ? x : u;
};

/// Los fallos que da una web que no atiende por https: rechaza, corta, no habla TLS, tarda o su certificado no vale.
const SIN_CIFRAR = [-100, -101, -102, -104, -107, -113, -118, -120, -200, -201, -202];
module.exports = Base =>
  class Paginas extends Base {
    vigila(p) {
      const { vista } = p,
        wc = vista.webContents;
      deWC.set(wc, { v: this, p });
      const mia = () => deWC.get(wc)?.v || this,
        pinta = () => mia().pinta();
      this.vigilaFoco(p);
      this.teclas(wc);
      P.webrtc(wc);
      const cambia = (u, nueva) => {
        p.url = asentada(u);
        if (nueva) {
          mia().ponFondo(p, u);
          if (mia().actual === p) mia().cierraPanel(['avanzada', 'guardar']);
          p.quitados = p.yendo?.quitados || 0;
          p.cortados = p.yendo?.cortados || 0;
          p.enviado = !!p.yendo?.enviado;
          p.yendo = null;
          p.rota = '';
          p.videos = p.videoDebajo = null;
          p.capta = false;
          p.vuelta = (p.vuelta || 0) + 1;
          p.insiste = p.recargada?.url === u && Date.now() - p.recargada.t < 90e3 ? p.recargada.n : 0;
          p.medios = (p.medios || []).filter(m => m.de === u.split('#')[0]);
          // Dentro de la misma web se deja: si es el mismo, Chromium no vuelve a avisar.
          const o = D.origen(p.url);
          if (!o || o !== p.deQuien) p.icono = '';
          p.deQuien = o; // «p.url» no sirve para comparar: cambia nada más pedir otra dirección.
          // Al recargar tampoco avisa del título si no cambia.
          if (u !== p.yaEra) p.titulo = '';
          p.yaEra = u;
          p.pedidos = p.pedidos.filter(x => x.sigue || (x.fin(null), false));
          mia().muestra();
        }
        if (!this.privada) {
          D.visita(u, wc.getTitle());
          S.inicios();
        }
        guardaSesion();
        pinta();
      };
      // El motor de Windows 7 da los datos sueltos; los nuevos, dentro del aviso.
      const va = sigue => (e, u, dentro, principal) => {
        if ((e.isMainFrame ?? principal) && !(e.isSameDocument ?? dentro))
          p.yendo = { url: e.url ?? u, quitados: 0, cortados: 0, enviado: sigue && p.yendo?.enviado };
      };
      wc.on('did-start-navigation', va(false));
      wc.on('did-redirect-navigation', va(true));
      wc.on('did-navigate', (_, u) => cambia(u, true));
      wc.on('did-navigate-in-page', (_, u, principal) => {
        if (principal) cambia(u, false);
      });
      wc.on('page-title-updated', (_, t) => {
        p.titulo = t;
        const h = D.datos().historial.at(-1);
        if (!this.privada && h?.url === p.url) {
          h.titulo = t;
          D.guardar();
          S.inicios();
        }
        pinta();
      });
      wc.on('page-favicon-updated', async (_, l) => {
        const turno = (p.turnoIcono = (p.turnoIcono || 0) + 1);
        p.ultimoIcono = '';
        p.bajandoIcono = true;
        const i = await icono(l, this.ses, D.origen(p.url));
        // Si mientras tanto ha llegado otro aviso, vale el último.
        if (wc.isDestroyed() || p.turnoIcono !== turno) return;
        p.bajandoIcono = false;
        p.sinIcono = !i;
        p.ultimoIcono = i;
        p.icono = D.origen(wc.getURL()) ? i : '';
        S.inicios();
        pinta();
      });
      wc.on('did-start-loading', () => {
        p.cargando = true;
        p.sinIcono = false;
        clearTimeout(p.relojIcono);
        pinta();
      });
      // Lo que no llegó a abrirse (la web no manda nada, se ha parado o se ha elegido quedarse) no puede dejar su dirección puesta
      // encima de otra página.
      p.asienta = () => {
        if (p.pide || wc.isDestroyed()) return;
        const u = asentada(wc.getURL() || (p.deWeb ? 'about:blank' : p.url));
        if (u !== p.url) {
          p.url = u;
          pinta();
        }
      };
      wc.on('did-stop-loading', () => {
        p.cargando = false;
        p.asienta();
        // Otra web con el mismo icono: tampoco avisa.
        if (!p.icono && D.origen(wc.getURL())) p.icono = p.ultimoIcono || '';
        p.titulo ||= wc.getTitle();
        pinta();
        // El aviso del favicon puede llegar un poco después que la página: el globo espera, para no parpadear.
        clearTimeout(p.relojIcono);
        p.relojIcono = setTimeout(() => {
          if (p.icono || p.bajandoIcono || wc.isDestroyed()) return;
          p.sinIcono = true;
          pinta();
        }, 400);
        S.Ventana.alParar?.(mia(), p);
        N.mira(mia(), p);
        L.mira(mia(), p).catch(e => console.error('Cómo presentarse:', e.message));
      });
      wc.on('media-started-playing', () => F.mira(p));
      wc.on('media-paused', () => F.mira(p));
      wc.on('audio-state-changed', e => {
        p.suena = e.audible;
        p.sono = Date.now();
        pinta();
      });
      wc.on('did-fail-load', (_, c, texto, u, principal) => {
        if (!principal || c === -3 || !/^https?:/.test(u)) return;
        const mala = p.porFraude;
        p.porFraude = null;
        if (mala && c === -20) return H.avisa(p, mala.u, mala.s); // En una redirección, «u» es la primera dirección.
        // «https» se supuso al escribirla sin él: si no contesta, se prueba sin cifrar, una vez.
        // Con la VPN no: por la red Tor, quien hace de salida podría cortar lo cifrado para leer lo demás.
        if (p.supuesta === u) {
          p.supuesta = null;
          if (c > -200 && !R.cambiaSalida()) return mia().carga(p, u.replace('https:', 'http:'));
          p.sinCifrar = u; // Se deja elegir en la página de error.
        } else if (p.sinCifrar !== u) p.sinCifrar = null;
        // Con Tor se ha pedido cifrada. Si la web no puede, se dice y se deja entrar igual.
        const sin = mia().tor && T.cambiadas.has(u) && SIN_CIFRAR.includes(Math.trunc(c)) ? '&sin=1' : '';
        const vpn =
          !mia().tor && R.activa()
            ? '&vpn=' + (R.cambiaSalida() ? 'tor' : 'propia') + (p.sinCifrar === u ? '&http=1' : '')
            : '';
        wc.loadURL(
          `ruster://error/?c=${c}&t=${encodeURIComponent(texto)}&u=${encodeURIComponent(u)}${sin}${vpn}`,
        ).catch(() => {});
      });
      wc.on('render-process-gone', (_, d) => {
        if (d.reason !== 'clean-exit' && !wc.isDestroyed())
          wc.loadURL(`ruster://error/?c=caida&u=${encodeURIComponent(p.url)}`).catch(() => {});
      });
      wc.on('unresponsive', async () => {
        const v = mia();
        const { response } = await dialog.showMessageBox(v.w, {
          message: 'Esta página no responde',
          detail: p.titulo,
          buttons: ['Esperar', 'Cerrar la página'],
          defaultId: 0,
        });
        if (response && !wc.isDestroyed()) wc.forcefullyCrashRenderer();
      });
      // Una web no puede entrar en las páginas internas: tienen los ajustes y las contraseñas.
      wc.on('will-frame-navigate', e => {
        if (/^magnet:/i.test(e.url)) {
          e.preventDefault();
          if (Date.now() - p.gesto < 10000) S.Ventana.magnet?.(mia(), e.url);
          return;
        }
        if (esInterna(e.url) && !(e.frame?.url || '').startsWith('ruster://')) e.preventDefault();
      });
      // Tampoco si es el servidor el que lo manda: eso no pasa por el aviso de arriba.
      wc.on('will-redirect', e => {
        if (esInterna(e.url)) e.preventDefault();
      });
      // En una web usada como aplicación, los enlaces de fuera van al navegador.
      wc.on('will-navigate', e => {
        // Una fijada se queda en su web: el enlace a otra se abre aparte. Solo si se ha pulsado un enlace, no lo que cambie la página.
        if (p.fijada && /^https?:/.test(e.url) && e.url === p.enlace && Date.now() - p.gesto < 1500) {
          const [a, b] = [e.url, p.url].map(u => dominio(D.huesped(u)));
          if (a !== b) {
            e.preventDefault();
            return void mia().nueva(e.url, { tras: p });
          }
        }
        const w = mia().web;
        if (w && /^https?:/.test(e.url) && !w.suya(e.url) && D.huesped(wc.getURL()) && w.suya(wc.getURL())) {
          e.preventDefault();
          S.Ventana.fuera(e.url);
        }
      });
      wc.on('input-event', (_, i) => {
        if (/^(mouseDown|mouseUp|keyDown|rawKeyDown|gestureTap|touchEnd)$/.test(i.type)) p.gesto = Date.now();
      });
      wc.setWindowOpenHandler(d => {
        if (esInterna(d.url) && !esInterna(wc.getURL())) return { action: 'deny' };
        const v = mia();
        if (/^magnet:/i.test(d.url)) {
          if (Date.now() - p.gesto < 10000) S.Ventana.magnet?.(v, d.url);
          return { action: 'deny' };
        }
        if (v.web) {
          if (!v.web.suya(d.url)) {
            if (/^https?:/.test(d.url)) S.Ventana.fuera(d.url);
            return { action: 'deny' };
          }
          if (v.web.ventanas)
            return {
              action: 'allow',
              createWindow: o => new S.Ventana({ web: v.web }).nueva(d.url, { opciones: o }).vista.webContents,
            };
        }
        // Ventanas que nadie ha pedido con un clic: se avisa y se dejan elegir, como en Chrome.
        if (Date.now() - p.gesto > 5000) {
          v.avisa(
            'Se ha bloqueado una ventana emergente',
            /^https?:/.test(d.url) ? { texto: 'Abrirla', hacer: () => v.nueva(d.url, { tras: p }) } : null,
          );
          return { action: 'deny' };
        }
        return {
          action: 'allow',
          createWindow: o => {
            if (d.disposition === 'new-window' && d.features) {
              const n = new S.Ventana({
                privada: v.privada,
                emergente: true,
                ancho: Math.max(420, o.width || 620),
                alto: Math.max(360, (o.height || 640) + 84),
              });
              return n.nueva(d.url, { opciones: o }).vista.webContents;
            }
            const t = v.nueva(d.url, { delante: d.disposition !== 'background-tab', opciones: o, tras: p });
            t.madre = p.id;
            return t.vista.webContents;
          },
        };
      });
      wc.on('will-prevent-unload', e => {
        const v = mia();
        if (p.durmiendo) return v.desvela(p, 'tiene cambios sin guardar');
        v.elige(p);
        v.preguntando = true;
        const r = dialog.showMessageBoxSync(v.w, {
          type: 'question',
          message: '¿Salir de esta página?',
          detail: 'Puede que no se guarden los cambios que has hecho.',
          buttons: ['Salir', 'Quedarme'],
          defaultId: 1,
          cancelId: 1,
        });
        v.preguntando = false;
        if (r === 0) e.preventDefault();
        else v.queda?.();
      });
      // La página se cierra a sí misma (pagos, inicio de sesión): Chromium solo avisa, hay que hacerlo.
      wc.on('close', () => {
        if (!wc.isDestroyed()) wc.close();
      });
      wc.on('destroyed', () => {
        const v = mia();
        deWC.delete(wc);
        if (p.vista !== vista) return;
        if (p.durmiendo && !v.w.isDestroyed()) v.dormida(p);
        else v.quita(p);
      });
      // Al cerrar, Chromium aún manda avisos sueltos cuando la ventana ya no está.
      const si = f => (_, x) => {
        const v = mia();
        if (!v.w.isDestroyed()) f(v, x);
      };
      wc.on(
        'enter-html-full-screen',
        si(v => {
          // Solo la activa: a la otra no la ha tocado nadie.
          if (v.actual === p) v.pantallaCompleta(true);
          else wc.executeJavaScript(SAL_YA).catch(() => {});
        }),
      );
      wc.on(
        'leave-html-full-screen',
        si(v => v.actual === p && v.pantallaCompleta(false)),
      );
      wc.on(
        'found-in-page',
        si((v, r) => v.actual === p && v.alPanel({ encontrado: [r.activeMatchOrdinal, r.matches] })),
      );
      wc.on(
        'zoom-changed',
        si((v, s) => v.zoom(s === 'in' ? 1 : -1, wc)),
      );
      wc.on(
        'update-target-url',
        si((v, u) => {
          if (u) p.enlace = u;
          v.w.webContents.send('enlace', u);
        }),
      );
      wc.on(
        'context-menu',
        si((v, c) => {
          v.toca(p);
          v.menuPagina(p, c);
        }),
      );
    }
    pantallaCompleta(si) {
      if (this.completa === si) return;
      this.completa = si;
      if (si) {
        this.yaCompleta = this.w.isFullScreen();
        this.w.setFullScreen(true);
        // Una web a pantalla completa puede dibujar un navegador entero, con su barra y su candado.
        const h = D.huesped(this.wc?.getURL() || '');
        if (h) this.avisa(`${h} ocupa toda la pantalla. Para salir, pulsa Esc.`);
      } else {
        if (!this.yaCompleta) this.w.setFullScreen(false);
        if (this.wc?.isCurrentlyAudible !== undefined) this.wc?.executeJavaScript(SAL).catch(() => {});
      }
      this.coloca();
      this.pinta();
    }
    zoom(n, wc = this.wc) {
      if (!wc) return;
      wc.setZoomLevel(n ? Math.max(-6, Math.min(8, wc.getZoomLevel() + n * 0.5)) : 0);
      this.avisa('Zoom: ' + Math.round(wc.getZoomFactor() * 100) + ' %');
      this.pinta();
    }
    /// Las herramientas para desarrolladores. Cerradas cuando aún se están abriendo, a veces se caía el motor entero.
    herramientas() {
      const wc = this.wc;
      if (!wc) return;
      if (!wc.isDevToolsOpened()) {
        this.abriendo.add(wc);
        // El aviso llega desde dentro de su apertura: se espera un poco a que acabe del todo.
        wc.once('devtools-opened', () => setTimeout(() => this.abriendo.delete(wc), 300));
        return wc.openDevTools();
      }
      if (!this.abriendo.has(wc)) return wc.closeDevTools();
      // Pedido mientras se abren: se cierran en cuanto se pueda.
      const reloj = setInterval(() => {
        if (!wc.isDestroyed() && this.abriendo.has(wc)) return;
        clearInterval(reloj);
        if (!wc.isDestroyed()) wc.closeDevTools();
      }, 100);
    }
  };
