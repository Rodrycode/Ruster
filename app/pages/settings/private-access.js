// Cómo se abre cada web y si lleva escudo, por categorías. Las de adultos y apuestas no salen hasta que se piden.
seccion('acceso-privado', t('privado.titulo'), d => {
  return (() => {
    let solo = '';
    const s = el('section'),
      R = 'display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;width:100%',
      pinta = async arriba => {
        const m = await di('mayores'),
          y = arriba ? 0 : s.querySelector('.tor')?.scrollTop || 0;
        const cab = fila(txt(t('privado.contenido'), t('privado.nota'), 1)),
          mas = fila(
            txt(t('privado.adultosApuestas'), m.todas ? t('privado.adultosVistos') : t('privado.oculto'), 1),
            bot(m.todas ? t('comun.ocultar') : t('privado.mostrar'), async () => {
              await di('mayores-si', !m.todas);
              pinta();
            }),
          );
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
          por = (a, b) => t.compara(a, b),
          /// Las de Ruster se guardan con una clave, «@adultos»; las del usuario, con su nombre.
          nombreCat = k => (k[0] === '@' ? t('privado.cat.' + k.slice(1)) : k),
          deMayores = ['@adultos', '@apuestas'],
          cats = [
            ...new Set([
              ...'tele musica juegos social ia trabajo compras noticias viajes bancos tramites otras'
                .split(' ')
                .map(k => '@' + k),
              ...(m.todas ? deMayores : []),
              ...l.map(x => x.cat),
            ]),
          ].sort((a, b) => (a === '@otras') - (b === '@otras') || por(nombreCat(a), nombreCat(b)));
        const como = (x, f) =>
          el(
            'select',
            { ariaLabel: x ? t('privado.comoSeAbreEsa', { web: nom(x) }) : t('marcadores.comoSeAbre'), onchange: f },
            [
              ['normal', t('inicio.normal')],
              ['incognito', t('comun.incognito')],
              ['tor', 'Tor'],
            ].map(([v, dice]) =>
              el('option', {
                value: v,
                textContent: dice,
                selected: v === (x ? x.modo || 'incognito' : deMayores.includes(solo) ? 'incognito' : 'normal'),
              }),
            ),
          );
        const cuantas = c => l.filter(x => x.cat === c).length,
          igual = v => {
            v = v.trim().slice(0, 40);
            return cats.find(c => nombreCat(c).toLowerCase() === v.toLowerCase()) || v;
          },
          punto = c =>
            el('span', {
              className: 'pt',
              style: `background:hsl(${[...nombreCat(c)].reduce((n, q) => (n * 31 + q.charCodeAt(0)) >>> 0, 7) % 360} 60% 52%)`,
            });
        // La categoría se elige; «Nueva categoría…» cambia el desplegable por una casilla. `leer` da lo elegido.
        const clase = (v, nombre, f) => {
          const c = el('span', { className: 'cl' }),
            lista = () => {
              const q = el(
                'select',
                { ariaLabel: nombre, onchange: () => (q.value === '+' ? nueva() : f && f(q.value)) },
                [...new Set([...cats, v].filter(Boolean))].map(k =>
                  el('option', { value: '=' + k, textContent: nombreCat(k), selected: k === v }),
                ),
                el('option', { value: '+', textContent: t('privado.nuevaCategoriaMas') }),
              );
              c.leer = () => q.value.slice(1);
              c.replaceChildren(q);
            },
            nueva = () => {
              let ya;
              const q = el('input', {
                  type: 'text',
                  placeholder: t('privado.nuevaCategoria'),
                  ariaLabel: t('privado.nuevaCategoria'),
                  maxLength: 40,
                }),
                fin = () => {
                  if (ya) return;
                  ya = 1;
                  const cual = igual(q.value);
                  cual && f ? f('=' + cual) : lista();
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
            placeholder: t('comun.ejemplo'),
            ariaLabel: t('privado.direccion'),
            spellcheck: false,
            style: 'flex:2;min-width:150px',
          }),
          clase(x?.cat || solo || '@otras', t('privado.categoria')),
          como(x),
        ];
        if (solo && !cuantas(solo)) solo = '';
        const [u, c, o] = casillas(),
          orden = el(
            'select',
            {
              ariaLabel: t('privado.ordenarLista'),
              onchange: async e => {
                await di('mayores-orden', e.target.value);
                pinta(1);
              },
            },
            [
              ['categoria', t('privado.porCategoria')],
              ['nombre', t('privado.porNombre')],
            ].map(([v, dice]) => el('option', { value: v, textContent: dice, selected: v === m.orden })),
          );
        const escudo = x => {
          const si = x.escudo !== false,
            b = el('button', {
              className: 'es' + (si ? ' si' : ''),
              title: si ? t('privado.escudoSi') : t('privado.escudoNo'),
              ariaLabel: t('privado.escudoEn', { web: nom(x) }),
              ariaPressed: String(si),
              onclick: async () => {
                if (x.modo !== 'normal') return pon(l.map(z => (z === x ? { ...x, escudo: !si } : z)));
                await di('mayores-escudo', x.url);
                pinta();
              },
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
            clase(x.cat, t('privado.categoriaDe', { web: nom(x) }), v =>
              pon(l.map(z => (z === x ? { ...x, cat: v.slice(1) } : z))),
            ),
            como(x, e => pon(l.map(z => (z === x ? { ...x, modo: e.target.value } : z)))),
            escudo(x),
            quita(t('comun.editar'), () => {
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
                  el('button', { className: 'b', textContent: t('comun.guardar') }),
                  el('button', {
                    type: 'button',
                    className: 'q',
                    textContent: t('comun.cancelar'),
                    onclick: () => pinta(),
                  }),
                ),
              );
              u.focus();
            }),
            quita(t('comun.quitar'), () => pon(l.filter(z => z !== x))),
            bot(t('comun.abrir'), () => di('abre-lista', x.url)),
          );
          return r;
        };
        const titulo = k => {
          const h = el(
            'div',
            { className: 'gr' },
            punto(k),
            el('b', { textContent: nombreCat(k) }),
            el('small', { textContent: cuantas(k) }),
            quita(t('comun.cambiarNombre'), () => {
              let ya;
              const q = el('input', {
                  type: 'text',
                  value: nombreCat(k),
                  maxLength: 40,
                  ariaLabel: t('privado.nombreCategoria'),
                }),
                fin = () => {
                  if (ya) return;
                  ya = 1;
                  // Con el mismo nombre no se toca; con otras mayúsculas, se queda como se ha escrito.
                  const v = q.value.trim(),
                    n = !v || v === nombreCat(k) ? k : igual(v) === k ? v : igual(v);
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
              { className: 'chs', style: 'margin:0', role: 'group', ariaLabel: t('privado.verUna') },
              [['', t('privado.todas'), l.length], ...cats.filter(cuantas).map(k => [k, nombreCat(k), cuantas(k)])].map(
                ([k, dice, n]) =>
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
                    dice,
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
              el('button', { className: 'b', textContent: t('comun.anadir') }),
            ),
          ),
          mas,
          ...(m.propia
            ? [
                fila(
                  txt(t('privado.volver')),
                  bot(t('privado.restaurar'), async e => {
                    if (!e.target.dataset.si) {
                      e.target.dataset.si = 1;
                      e.target.textContent = t('privado.restaurarSeguro');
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
