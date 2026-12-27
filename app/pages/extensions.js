// ruster://extensiones/
const botonTienda = () => bot('Ir a la Web Store', () => di('tienda'));
pagina(async () => {
  const { posible, lista } = await di('extensiones');
  if (!posible) return nada('De incógnito y con Tor no hay extensiones. Ábrelas desde una ventana normal.');
  const haz = async (o, x) => {
      avisa(await di(o, x));
      ver();
    },
    detalle = (t, l) =>
      l.length > 0 && [
        el('p', { className: 'largo', textContent: t }),
        el('ul', {}, ...l.map(y => el('li', { textContent: y }))),
      ];
  const una = x => {
    const mas = el(
        'div',
        { className: 'det', hidden: true },
        detalle('Puede:', x.puede),
        !x.puede.length && el('p', { textContent: 'No pide ningún permiso especial.' }),
        detalle('En Ruster no le funciona:', x.falta),
        x.carpeta && el('p', { className: 'largo', textContent: 'Está en ' + x.carpeta }),
        el(
          'div',
          { className: 'acc' },
          x.opciones && bot('Opciones', () => di('extension-opciones', x.id)),
          x.activa &&
            bot(x.fijada ? 'Quitar de la barra' : 'Dejar en la barra', () =>
              haz('extension-fija', { id: x.id, si: !x.fijada }),
            ),
          bot('Quitar de Ruster…', async () => (await di('extension-quita', x.id)) && ver()),
        ),
      ),
      ver_ = quita('Detalles', () => {
        mas.hidden = !mas.hidden;
        ver_.textContent = mas.hidden ? 'Detalles' : 'Ocultar';
        ver_.ariaExpanded = String(!mas.hidden);
      });
    ver_.ariaExpanded = 'false';
    return [
      fila(
        ico({ icono: x.icono, titulo: x.nombre, url: x.id }),
        txt(
          x.nombre,
          x.fallo
            ? `${x.fallo} · versión ${x.version}`
            : [`Versión ${x.version}`, x.descripcion].filter(Boolean).join(' · '),
        ),
        ver_,
        el('input', {
          type: 'checkbox',
          className: 'i',
          checked: x.activa,
          ariaLabel: 'Usar ' + x.nombre,
          onchange: e => haz('extension-activa', { id: x.id, si: e.target.checked }),
        }),
      ),
      x.sobra && fila(txt(x.sobra, 'Puedes quitarla. Aquí no puede bloquear nada', 1)),
      x.espera &&
        fila(
          txt(`La versión ${x.espera.version} pide más permisos`, 'Podrá: ' + x.espera.puede.join('. '), 1),
          bot('Actualizar', () => haz('extension-sube', x.id)),
        ),
      mas,
    ];
  };
  return [
    lista.length
      ? el('section', {}, ...lista.map(una))
      : nada('No hay ninguna. En la Web Store están las de Chrome; muchas funcionan en Ruster, no todas.'),
    el(
      'section',
      {},
      fila(txt('Chrome Web Store', 'Al añadir una, Ruster enseña antes qué podrá hacer', 1), botonTienda()),
      fila(
        txt('Actualizaciones', 'Se buscan solas una vez al día. Si una pide más permisos, se te pregunta', 1),
        bot('Buscar ahora', () => haz('extensiones-al-dia')),
      ),
      fila(
        txt('Cargar una carpeta', 'Para probar una extensión que estés haciendo', 1),
        bot('Elegir…', () => haz('extension-carpeta')),
      ),
    ),
    el('p', {
      className: 'nota',
      textContent:
        'Una extensión puede leer lo que haces en las webs. En las páginas de Ruster, como esta o la de contraseñas, no pueden entrar. En el panel de Claude sí actúan.',
    }),
  ];
});
