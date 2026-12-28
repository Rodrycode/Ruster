'use strict';
// Los atajos de teclado: los mismos que Chrome.
const F = require('./fill'),
  J = require('../reading/reader'),
  S = require('./shared'),
  Z = require('../extensions/extensions');
const { INICIO, MAC, deWC } = S;

module.exports = Base =>
  class Teclado extends Base {
    teclas(wc) {
      wc.on('before-input-event', (e, i) => {
        const v = deWC.get(wc)?.v || this;
        if (wc === v.wc && Date.now() < v.calla) {
          v.calla = Date.now() + S.CALLA;
          return e.preventDefault();
        }
        if (wc === v.wc && F.tecla(v, i)) return e.preventDefault();
        if (i.type !== 'keyDown') return;
        const c = MAC ? i.meta : i.control,
          k = i.key.length === 1 ? i.key.toLowerCase() : i.key,
          s = i.shift,
          l = v.visibles(),
          n = l.indexOf(v.actual);
        const salta = d => v.elige(l[(n + d + l.length) % l.length]);
        let f;
        if (i.alt && s && !c && i.code === 'KeyN') f = () => S.conTor();
        else if (i.control && k === 'Tab') f = () => salta(s ? -1 : 1);
        else if (c && !i.alt) {
          f = {
            t: s ? () => v.reabre() : () => v.nueva(),
            w: s ? () => v.w.close() : () => v.cierraActual(),
            n: s ? () => S.privada() : () => new S.Ventana().nueva(),
            l: () => v.enfocaBarra(),
            r: () => v.recarga(s),
            f: () => v.abre('buscar'),
            p: () => v.wc?.print(),
            s: s ? () => v.capturar() : () => v.guardaPagina(),
            d: () => v.guardar(),
            0: () => v.zoom(0),
            '+': () => v.zoom(1),
            '=': () => v.zoom(1),
            '-': () => v.zoom(-1),
            PageDown: () => salta(1),
            PageUp: () => salta(-1),
            ',': () => v.abreInterna('ruster://ajustes/'),
          }[k];
          if (!f && s)
            f = {
              a: () => v.listaPestanas(),
              b: () => v.cambiaBarra(),
              o: () => v.abreInterna('ruster://favoritos/'),
              i: () => v.herramientas(),
            }[k];
          if (!f && !s)
            f = MAC
              ? {
                  y: () => v.abreInterna('ruster://historial/'),
                  '[': () => v.atras(),
                  ']': () => v.wc?.navigationHistory.goForward(),
                  q: () => S.Ventana.salir(),
                }[k]
              : {
                  h: () => v.abreInterna('ruster://historial/'),
                  j: () => v.abreInterna('ruster://descargas/'),
                  u: () => v.wc && v.nueva('view-source:' + v.wc.getURL(), { tras: v.actual }),
                  k: () => v.enfocaBarra(),
                }[k];
          if (!f && /^[1-9]$/.test(k)) f = () => v.elige(k === '9' ? l.at(-1) : l[k - 1]);
        } else if (i.alt && !i.control && !i.meta && !MAC)
          f = {
            ArrowLeft: () => v.atras(),
            ArrowRight: () => v.wc?.navigationHistory.goForward(),
            Home: () => v.ir(INICIO),
            d: () => v.enfocaBarra(),
            r: () => J.cambia(v),
          }[k];
        else if (MAC && i.meta && i.alt && i.code === 'KeyR') f = () => J.cambia(v);
        else if (MAC && i.meta && i.alt)
          f = { i: () => v.herramientas(), l: () => v.abreInterna('ruster://descargas/') }[k];
        else if (!i.alt && !i.control && !i.meta)
          f = {
            F5: () => v.recarga(s),
            F11: () => v.w.setFullScreen(!v.w.isFullScreen()),
            F12: () => v.herramientas(),
            F6: () => v.enfocaBarra(),
            F3: () => v.abre('buscar'),
            Escape: s && !MAC && (() => v.abreInterna('ruster://tareas/')),
          }[k];
        // Los de las extensiones, solo si Ruster no usa esa combinación.
        f ||= Z.atajo(v, i);
        if (
          f &&
          !(v.emergente && ['t', 'T'].includes(i.key)) &&
          !(v.web && (c || i.alt) && ['n', 'l', 'k', 'h', 'j', 'd', 'a', 'b', 'o', ',', 'Home'].includes(k))
        ) {
          e.preventDefault();
          f();
        }
      });
    }
  };
