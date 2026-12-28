// ruster://ajustes/ Lo que comparten sus secciones. Cada una va en su archivo y se apunta aquí con `seccion`.
const SECCIONES = [];
/// `id` sale en la dirección (ruster://ajustes/#escudo). `f` recibe los ajustes y da lo que va dentro.
const seccion = (id, titulo, f) => SECCIONES.push({ id, titulo, f });
const aj = (k, v) => di('ajuste', { k, v }),
  int = (d, k, t, s) =>
    fila(
      txt(t, s, 1),
      el('input', {
        type: 'checkbox',
        className: 'i',
        ariaLabel: t,
        checked: d[k],
        onchange: e => aj(k, e.target.checked),
      }),
    );
