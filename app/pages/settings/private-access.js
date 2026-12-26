// La lista de webs para adultos y de apuestas, que se abren de incógnito o con Tor.
seccion('acceso-privado', 'Acceso privado', d => {
  return (() => {
    let solo = '';
    const s = el('section'),
      R = 'display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;width:100%',
      pinta = async arriba => {
        const m = await di('mayores'),
          y = arriba ? 0 : s.querySelector('.tor')?.scrollTop || 0;
        const cab = fila(
          txt(
            m ? 'Contenido para adultos y apuestas' : 'Este apartado es solo para mayores de edad',
            m
              ? 'Ponlas en las categorías que quieras y elige en cada una si se abre de incógnito o con Tor, también al escribir su dirección. El escudito enciende o apaga el bloqueo de anuncios en ella. Nunca quedan en el historial. Incógnito no esconde tu conexión; Tor sí, pero muchas de apuestas no lo dejan entrar'
              : 'Adultos y apuestas. Está oculto hasta que lo confirmes',
            1,
          ),
          bot(m ? 'Ocultar' : 'Soy mayor de 18 años', async () => {
            await di('mayores-si', !m);
            pinta();
          }),
        );
        if (!m) return s.replaceChildren(cab);
        const l = m.lista,
          nom = x => {
            const u = new URL(x.url);
            return u.hostname.replace(/^www\./, '') + (u.pathname + u.search).replace(/^\/$/, '');
          },
          pon = async x => {
            const e = await di('mayores-pon', x);
            if (e) {
              avisa(e);
              return false;
            }
            pinta();
            return true;
          },
          por = (a, b) => a.localeCompare(b, 'es'),
          cats = [...new Set(['Pornografía', 'Apuestas', ...l.map(x => x.cat)])].sort((a, b) => por(a, b));
        const como = (x, f) =>
          el(
            'select',
            { ariaLabel: 'Cómo se abre' + (x ? ' ' + nom(x) : ''), onchange: f },
            [
              ['incognito', 'Incógnito'],
              ['tor', 'Tor'],
            ].map(([v, t]) => el('option', { value: v, textContent: t, selected: v === (x?.modo || 'incognito') })),
          );
        const cuantas = c => l.filter(x => x.cat === c).length,
          igual = v => {
            v = v.trim().slice(0, 40);
            return cats.find(c => c.toLowerCase() === v.toLowerCase()) || v;
          },
          punto = c =>
            el('span', {
              className: 'pt',
              style: `background:hsl(${[...c].reduce((n, q) => (n * 31 + q.charCodeAt(0)) >>> 0, 7) % 360} 60% 52%)`,
            });
        // La categoría se elige; «Nueva categoría…» cambia el desplegable por una casilla. `leer` da lo elegido.
        const clase = (v, nombre, f) => {
          const c = el('span', { className: 'cl' }),
            lista = () => {
              const q = el(
                'select',
                { ariaLabel: nombre, onchange: () => (q.value === '+' ? nueva() : f && f(q.value)) },
                [...new Set([...cats, v].filter(Boolean))].map(t =>
                  el('option', { value: '=' + t, textContent: t, selected: t === v }),
                ),
                el('option', { value: '+', textContent: 'Nueva categoría…' }),
              );
              c.leer = () => q.value.slice(1);
              c.replaceChildren(q);
            },
            nueva = () => {
              let ya;
              const q = el('input', {
                  type: 'text',
                  placeholder: 'Nueva categoría',
                  ariaLabel: 'Nueva categoría',
                  maxLength: 40,
                }),
                fin = () => {
                  if (ya) return;
                  ya = 1;
                  const t = igual(q.value);
                  t && f ? f('=' + t) : lista();
                };
              q.onkeydown = e => {
                if (e.key === 'Escape') {
                  ya = 1;
                  lista();
                } else if (e.key === 'Enter' && f) {
                  e.preventDefault();
                  fin();
                }
              };
              if (f) q.onblur = fin;
              c.leer = () => igual(q.value);
              c.replaceChildren(q);
              q.focus();
            };
          lista();
          return c;
        };
        const casillas = x => [
          el('input', {
            type: 'text',
            value: x?.url || '',
            placeholder: 'ejemplo.com',
            ariaLabel: 'Dirección de la web',
            spellcheck: false,
            style: 'flex:2;min-width:150px',
          }),
          clase(x?.cat || solo || 'Pornografía', 'Categoría'),
          como(x),
        ];
        if (solo && !cuantas(solo)) solo = '';
        const [u, c, o] = casillas(),
          orden = el(
            'select',
            {
              ariaLabel: 'Ordenar la lista',
              onchange: async e => {
                await di('mayores-orden', e.target.value);
                pinta(1);
              },
            },
            [
              ['categoria', 'Por categoría'],
              ['nombre', 'Por nombre'],
            ].map(([v, t]) => el('option', { value: v, textContent: t, selected: v === m.orden })),
          );
        const escudo = x => {
          const si = x.escudo !== false,
            b = el('button', {
              className: 'es' + (si ? ' si' : ''),
              title: si
                ? 'Escudo encendido: quita anuncios. Pulsa para apagarlo en esta web'
                : 'Escudo apagado en esta web. Pulsa para encenderlo',
              ariaLabel: 'Escudo en ' + nom(x),
              ariaPressed: String(si),
              onclick: () => pon(l.map(z => (z === x ? { ...x, escudo: !si } : z))),
            });
          b.innerHTML =
            '<svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>' +
            (si ? '<path d="M8.500 12l2.500 2.500 4.500-5"/>' : '<path d="M4 3l16 18"/>') +
            '</svg>';
          return b;
        };
        const web1 = x => {
          const r = el(
            'div',
            { className: 'f tf' },
            txt(nom(x)),
            clase(x.cat, 'Categoría de ' + nom(x), v => pon(l.map(z => (z === x ? { ...x, cat: v.slice(1) } : z)))),
            como(x, e => pon(l.map(z => (z === x ? { ...x, modo: e.target.value } : z)))),
            escudo(x),
            quita('Editar', () => {
              const [u, c, o] = casillas(x);
              r.replaceChildren(
                el(
                  'form',
                  {
                    style: R,
                    onsubmit: e => {
                      e.preventDefault();
                      pon(l.map(z => (z === x ? { ...x, url: u.value, cat: c.leer(), modo: o.value } : z)));
                    },
                  },
                  u,
                  c,
                  o,
                  el('button', { className: 'b', textContent: 'Guardar' }),
                  el('button', {
                    type: 'button',
                    className: 'q',
                    textContent: 'Cancelar',
                    onclick: () => pinta(),
                  }),
                ),
              );
              u.focus();
            }),
            quita('Quitar', () => pon(l.filter(z => z !== x))),
            bot('Abrir', () => di('abre-lista', x.url)),
          );
          return r;
        };
        const titulo = k => {
          const h = el(
            'div',
            { className: 'gr' },
            punto(k),
            el('b', { textContent: k }),
            el('small', { textContent: cuantas(k) }),
            quita('Cambiar nombre', () => {
              let ya;
              const q = el('input', {
                  type: 'text',
                  value: k,
                  maxLength: 40,
                  ariaLabel: 'Nombre de la categoría',
                }),
                fin = () => {
                  if (ya) return;
                  ya = 1;
                  const t = q.value.trim() ? igual(q.value) : k,
                    n = q.value.trim() && t.toLowerCase() === k.toLowerCase() ? q.value.trim() : t;
                  if (n === k) return pinta();
                  if (solo === k) solo = n;
                  pon(l.map(z => (z.cat === k ? { ...z, cat: n } : z)));
                };
              q.onkeydown = e => {
                if (e.key === 'Enter') fin();
                if (e.key === 'Escape') {
                  ya = 1;
                  pinta();
                }
              };
              q.onblur = fin;
              h.replaceChildren(punto(k), q);
              q.focus();
              q.select();
            }),
          );
          return h;
        };
        const ve = l.filter(x => !solo || x.cat === solo).sort((a, b) => por(nom(a), nom(b))),
          filas =
            m.orden === 'nombre'
              ? ve.map(web1)
              : cats
                  .filter(k => cuantas(k) && (!solo || k === solo))
                  .flatMap(k => [titulo(k), ...ve.filter(x => x.cat === k).map(web1)]);
        s.replaceChildren(
          cab,
          el(
            'div',
            { className: 'f', style: 'align-items:flex-start' },
            el(
              'div',
              { className: 'chs', style: 'margin:0', role: 'group', ariaLabel: 'Ver una categoría' },
              [['', 'Todas', l.length], ...cats.filter(cuantas).map(k => [k, k, cuantas(k)])].map(([k, t, n]) =>
                el(
                  'button',
                  {
                    className: 'b' + (k === solo ? ' si' : ''),
                    ariaPressed: String(k === solo),
                    onclick: () => {
                      solo = k;
                      pinta(1);
                    },
                  },
                  k && punto(k),
                  t,
                  el('small', { textContent: n }),
                ),
              ),
            ),
            orden,
          ),
          el('div', { className: 'tor' }, filas),
          fila(
            el(
              'form',
              {
                style: R,
                onsubmit: async e => {
                  e.preventDefault();
                  if (!u.value.trim()) return;
                  const k = c.leer();
                  if (solo && k !== solo) solo = '';
                  await pon([...l, { url: u.value, cat: k, modo: o.value }]);
                },
              },
              u,
              c,
              o,
              el('button', { className: 'b', textContent: 'Añadir' }),
            ),
          ),
          ...(m.propia
            ? [
                fila(
                  txt('Volver a la lista original'),
                  bot('Restaurar', async e => {
                    if (!e.target.dataset.si) {
                      e.target.dataset.si = 1;
                      e.target.textContent = '¿Seguro? Se pierden tus cambios';
                      return;
                    }
                    await pon(null);
                  }),
                ),
              ]
            : []),
        );
        s.querySelector('.tor').scrollTop = y;
      };
    pinta();
    return s;
  })();
});
