// ruster://historial/
const H = { q: '', f: 3, n: 300 };
const busca = el('input', { type: 'search', placeholder: 'Buscar en el historial' });
let espera;
busca.oninput = () => {
  clearTimeout(espera);
  espera = setTimeout(() => {
    H.q = busca.value;
    H.n = 300;
    ver();
  }, 150);
};
pagina(async () => {
  const a = new Date(),
    dia = n => +new Date(a.getFullYear(), a.getMonth(), a.getDate() + n),
    hoy = dia(0),
    mes = +new Date(a.getFullYear(), a.getMonth(), 1),
    semana = dia(-(a.getDay() + 6) % 7);
  const F = [
      ['Hoy', hoy],
      ['Esta semana', semana],
      ['Este mes', mes],
      ['Todo', 0],
    ],
    {
      lista: l,
      total,
      cuentas,
    } = await di('historial', { q: H.q, desde: F[H.f][1], n: H.n, fechas: F.map(x => x[1]) }),
    G = new Map();
  // Lo reciente, por días; lo de antes de este mes y de esta semana, por meses.
  for (const h of l) {
    const f = new Date(h.t),
      y = f.getFullYear(),
      m = f.getMonth(),
      d = f.getDate(),
      porDia = h.t >= Math.min(mes, semana, dia(-1)),
      k = porDia ? +new Date(y, m, d) : +new Date(y, m, 1),
      g = G.get(k + '|' + porDia) || {
        k,
        porDia,
        hasta: porDia ? +new Date(y, m, d + 1) : Math.min(+new Date(y, m + 1, 1), Math.min(mes, semana, dia(-1))),
        v: [],
      };
    g.v.push(h);
    G.set(k + '|' + porDia, g);
  }
  const M = s => s[0].toUpperCase() + s.slice(1),
    nom = ({ k, porDia }) => {
      const f = new Date(k);
      if (!porDia) return M(f.toLocaleDateString('es', { month: 'long', year: 'numeric' }));
      const t = f.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
      return k === hoy ? 'Hoy, ' + t : k === dia(-1) ? 'Ayer, ' + t : M(t);
    };
  return [
    el(
      'div',
      { className: 'chs', role: 'group', ariaLabel: 'Cuándo' },
      F.map(([t], i) =>
        el(
          'button',
          {
            className: 'b' + (i === H.f ? ' si' : ''),
            ariaPressed: String(i === H.f),
            onclick: () => {
              H.f = i;
              H.n = 300;
              ver();
            },
          },
          t,
          el('small', { textContent: cuentas[i].toLocaleString('es') }),
        ),
      ),
      (cuentas[3] > 0 || !!H.q) &&
        el('button', {
          className: 'b peligro',
          textContent: 'Borrar todo el historial',
          onclick: async e => {
            const b = e.target;
            if (!b.dataset.si) {
              b.dataset.si = 1;
              b.textContent = '¿Seguro? Se borra todo';
              return;
            }
            await di('borrar', { historial: 1 });
            H.q = '';
            H.n = 300;
            const c = document.querySelector('input[type=search]');
            if (c) c.value = '';
            ver();
          },
        }),
    ),
    ...[...G.values()].flatMap(g => [
      el(
        'h2',
        {},
        nom(g),
        !H.q &&
          el('a', {
            textContent: 'Borrar',
            title: g.porDia ? 'Borrar este día' : 'Borrar este mes',
            onclick: async e => {
              const b = e.target;
              if (!b.dataset.si) {
                b.dataset.si = 1;
                b.textContent = g.porDia ? '¿Borrar el día entero?' : '¿Borrar el mes entero?';
                return;
              }
              await di('historial-quita', { desde: g.k, hasta: g.hasta });
              ver();
            },
          }),
      ),
      el(
        'section',
        {},
        g.v.map(h =>
          fila(
            el('time', {
              textContent: g.porDia
                ? new Date(h.t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })
                : new Date(h.t).toLocaleDateString('es', { day: 'numeric', month: 'short' }),
            }),
            web(h),
            quita('Quitar', async () => {
              await di('historial-quita', h);
              ver();
            }),
          ),
        ),
      ),
    ]),
    total > l.length &&
      el(
        'p',
        { style: 'text-align:center' },
        bot(`Ver más (quedan ${(total - l.length).toLocaleString('es')})`, () => {
          H.n += 600;
          ver();
        }),
      ),
    !l.length &&
      nada(
        H.q
          ? 'No hay nada con esas palabras'
          : H.f < 3 && cuentas[3]
            ? 'No hay visitas en estas fechas'
            : 'Aquí saldrán las webs que visites',
      ),
  ];
}, busca);
