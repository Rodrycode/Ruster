// Dentro del visor de PDF del motor, junto a su código. Hace lo que le falta fuera de Chrome: guardar y escribir texto.
// Dibujar, subrayar y borrar ya lo hace él. El texto, no: deja colocar la caja, pero la pieza que lo pinta solo está en Chrome. Aquí se
// enseña encima, y al guardar se mete en la copia con pdf-lib. Guardar lo hace el proceso principal: el visor no toca archivos.
pide => {
  const LETRAS = {
      'sans-serif': ['Arial, "Liberation Sans", sans-serif', 'Helvetica', 'Oblique'],
      serif: ['"Times New Roman", "Liberation Serif", serif', 'TimesRoman', 'Italic'],
      monospace: ['"Courier New", "Liberation Mono", monospace', 'Courier', 'Oblique'],
    },
    visor = () => document.querySelector('pdf-viewer');
  let M; // El código del visor: su lista de textos, la vista y las cuentas para colocarlos.

  // --- el texto a la vista ---
  let capa,
    editando = null,
    antes = '';
  const textos = () => (M ? [...M.Ink2Manager.getInstance().annotations.values()].flatMap(l => [...l.values()]) : []);
  /// Una caja con el texto, sin girar. `z`: cuánto mide una unidad de la página.
  const caja = (n, z) => {
    const e = document.createElement('div'),
      a = n.textAttributes,
      r = n.textBoxRect,
      tumbado = n.textOrientation % 2;
    e.textContent = n.text;
    e.style.cssText = `position:absolute;box-sizing:content-box;white-space:pre-wrap;overflow-wrap:break-word;left:0;top:0;transform-origin:0 0`;
    Object.assign(e.style, {
      width: (tumbado ? r.height : r.width) * z + 'px',
      height: (tumbado ? r.width : r.height) * z + 'px',
      font: `${a.styles.italic ? 'italic ' : ''}${a.styles.bold ? 'bold ' : ''}${a.size * z}px ${(LETRAS[a.typeface] || LETRAS['sans-serif'])[0]}`,
      color: `rgb(${a.color.r},${a.color.g},${a.color.b})`,
      textAlign: a.alignment,
    });
    return e;
  };
  /// Dónde empieza la caja y hacia dónde va, según cuántos cuartos esté girada.
  const girada = (r, g) =>
    `translate(${r.locationX + (g === 1 || g === 2 ? r.width : 0)}px,${r.locationY + (g > 1 ? r.height : 0)}px) rotate(${g * 90}deg)`;
  const pinta = () => {
    const w = visor()?.viewport,
      l = textos();
    if (!w || (!l.length && !capa)) return;
    const p = w.position,
      marca = [p.x, p.y, w.getZoom(), w.getClockwiseRotations(), w.size.width, w.size.height, editando].join();
    if (marca !== antes) {
      antes = marca;
      if (!capa) {
        capa = document.createElement('div');
        capa.id = 'ruster-textos';
        capa.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none';
        visor().shadowRoot.querySelector('#main').append(capa);
      }
      capa.replaceChildren(
        ...l
          .filter(n => n.id !== editando)
          .map(n => {
            const e = caja(n, w.getZoom());
            e.style.transform = girada(
              M.pageToScreenCoordinates(n.pageIndex, n.textBoxRect, w),
              (n.textOrientation + w.getClockwiseRotations()) % 4,
            );
            return e;
          }),
      );
    }
    // La vista no avisa al moverse: mientras haya textos, se mira en cada fotograma.
    if (l.length) requestAnimationFrame(pinta);
    else antes = '';
  };
  const cambia = () => {
    antes = '';
    pinta();
  };
  import('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/pdf_viewer_wrapper.js')
    .then(m => {
      if (!m.Ink2Manager || !m.PluginController || !m.pageToScreenCoordinates || chrome.pdfViewerPrivate.getTextInfo)
        return;
      const C = m.PluginController.getInstance();
      chrome.pdfViewerPrivate.getTextInfo = async () => ({ typefaces: [], mojoTextInfo: new ArrayBuffer(0) });
      C.editTextAnnotation = id => {
        editando = id;
        cambia();
      };
      C.finishTextAnnotation = () => {
        editando = null;
      };
      const imprime = C.print;
      C.print = function () {
        if (textos().length) return pide('imprime');
        return imprime.call(this);
      };
      m.Ink2Manager.getInstance().addEventListener('annotations-updated', cambia);
      M = m;
    })
    .catch(e => console.warn('Texto en el PDF:', e));
  // Fuera de Chrome, el visor no llega a avisar de que se pierde lo escrito.
  addEventListener('beforeunload', e => {
    if (visor()?.hasUnsavedEdits_) e.preventDefault();
  });

  // --- el texto dentro de la copia ---
  /// Las líneas como se ven: dónde empieza cada una y a qué altura se apoya.
  const lineas = n => {
    const e = caja(n, 1),
      l = [],
      r = document.createRange(),
      lienzo = document.createElement('canvas').getContext('2d');
    e.style.visibility = 'hidden';
    document.body.append(e);
    lienzo.font = getComputedStyle(e).font;
    const sube = lienzo.measureText('x').fontBoundingBoxAscent,
      b = e.getBoundingClientRect(),
      t = e.firstChild;
    let i = 0;
    for (const c of n.text) {
      r.setStart(t, i);
      r.setEnd(t, (i += c.length));
      const q = r.getClientRects()[0];
      if (!q || /[\r\n]/.test(c)) continue;
      const y = q.top - b.top;
      if (!l.length || Math.abs(l.at(-1).y - y) > 1) l.push({ t: '', x: q.left - b.left, y, base: y + sube, fin: 0 });
      l.at(-1).t += c === '\t' ? ' ' : c;
      l.at(-1).fin = q.right - b.left;
    }
    e.remove();
    return l.map(x => ({ ...x, t: x.t.trimEnd() })).filter(x => x.t);
  };
  /// Con letras que el PDF no trae de serie (cirílico, emojis…), la línea va como imagen.
  const dibuja = (n, x) => {
    const c = document.createElement('canvas'),
      g = 4,
      s = n.textAttributes.size,
      de = caja(n, 1).style;
    c.width = Math.ceil((x.fin - x.x + s) * g);
    c.height = Math.ceil(s * 1.6 * g);
    const k = c.getContext('2d');
    k.scale(g, g);
    k.font = de.font;
    k.fillStyle = de.color;
    k.fillText(x.t, 0, s * 1.2);
    return { url: c.toDataURL('image/png'), w: c.width / g, h: c.height / g, base: s * 1.2 };
  };
  const mete = async bytes => {
    await pide('biblioteca');
    const L = window.PDFLib,
      w = visor().viewport,
      doc = await L.PDFDocument.load(bytes, { updateMetadata: false }),
      hojas = doc.getPages(),
      letras = {};
    for (const n of textos()) {
      const hoja = hojas[n.pageIndex],
        a = n.textAttributes,
        r = n.textBoxRect,
        g = n.textOrientation,
        [, letra, cursiva] = LETRAS[a.typeface] || LETRAS['sans-serif'],
        mas = (a.styles.bold ? 'Bold' : '') + (a.styles.italic ? cursiva : ''),
        cual = letra === 'TimesRoman' && mas ? 'TimesRoman' + mas : letra + mas,
        f = (letras[cual] ||= await doc.embedFont(L.StandardFonts[cual])),
        q = hoja.getCropBox(),
        vuelta = (((hoja.getRotation().angle % 360) + 360) % 360) / 90,
        m = w.getPageScreenRect(n.pageIndex),
        // Puntos del PDF por cada unidad del visor.
        k = (vuelta % 2 ? q.height : q.width) / ((w.getClockwiseRotations() % 2 ? m.height : m.width) / w.getZoom()),
        // De un punto de la caja al de la página como se ve, y de ahí al del PDF, que cuenta desde abajo y sin girar.
        punto = (x, y) => {
          const u = (r.locationX + [x, r.width - y, r.width - x, y][g]) * k,
            v = (r.locationY + [y, x, r.height - y, r.height - x][g]) * k;
          return [
            [q.x + u, q.y + q.height - v],
            [q.x + v, q.y + u],
            [q.x + q.width - u, q.y + v],
            [q.x + q.width - v, q.y + q.height - u],
          ][vuelta];
        },
        rotate = L.degrees((vuelta - g) * 90);
      for (const x of lineas(n)) {
        let vale = true;
        try {
          f.encodeText(x.t);
        } catch {
          vale = false;
        }
        if (vale) {
          const [px, py] = punto(x.x, x.base);
          hoja.drawText(x.t, {
            x: px,
            y: py,
            size: a.size * k,
            font: f,
            color: L.rgb(a.color.r / 255, a.color.g / 255, a.color.b / 255),
            rotate,
          });
        } else {
          const i = dibuja(n, x),
            [px, py] = punto(x.x, x.base - i.base + i.h);
          hoja.drawImage(await doc.embedPng(i.url), { x: px, y: py, width: i.w * k, height: i.h * k, rotate });
        }
      }
    }
    return doc.save();
  };

  // --- guardar ---
  window.showSaveFilePicker = async o => {
    const nombre = String(o?.suggestedName || ''),
      v = visor(),
      suyo = !!o?.types, // Lo que va metido dentro de un PDF también se guarda por aquí, y puede ser cualquier cosa.
      notas = suyo && !!(v?.hasCommittedInk2Edits_ || v?.hasEdits_),
      conTexto = notas && textos().length > 0,
      l = [];
    if (!suyo || !(await pide('elige', { nombre, notas }))) throw new DOMException('Cancelado', 'AbortError');
    const manda = async b => {
      for (let i = 0; i < b.length; i += 16e6) await pide('trozo', b.slice(i, i + 16e6));
    };
    return {
      createWritable: async () => ({
        write: async b => {
          b = new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b);
          if (conTexto) return void l.push(b);
          try {
            await manda(b);
          } catch (e) {
            pide('suelta');
            throw e;
          }
        },
        close: async () => {
          try {
            if (conTexto) await manda(await mete(await new Blob(l).arrayBuffer()));
            await pide('fin');
          } catch (e) {
            pide('suelta', { mal: true });
            throw e;
          }
        },
        abort: () => pide('suelta'),
      }),
    };
  };
};
