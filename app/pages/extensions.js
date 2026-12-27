// ruster://extensiones/
const botonTienda = () => bot(t('extensiones.irTienda'), () => di('tienda'));
pagina(async () => {
  const { posible, lista } = await di('extensiones');
  if (!posible) return nada(t('extensiones.soloNormal'));
  const haz = async (o, x) => {
      avisa(await di(o, x));
      ver();
    },
    detalle = (titulo, l) =>
      l.length > 0 && [
        el('p', { className: 'largo', textContent: titulo }),
        el('ul', {}, ...l.map(y => el('li', { textContent: y }))),
      ];
  const una = x => {
    const mas = el(
        'div',
        { className: 'det', hidden: true },
        detalle(t('extensiones.puede'), x.puede),
        !x.puede.length && el('p', { textContent: t('extensiones.sinPermisos') }),
        detalle(t('extensiones.noFunciona'), x.falta),
        x.carpeta && el('p', { className: 'largo', textContent: t('extensiones.estaEn', { carpeta: x.carpeta }) }),
        el(
          'div',
          { className: 'acc' },
          x.opciones && bot(t('extensiones.opciones'), () => di('extension-opciones', x.id)),
          x.activa &&
            bot(x.fijada ? t('extensiones.quitarBarra') : t('extensiones.dejarBarra'), () =>
              haz('extension-fija', { id: x.id, si: !x.fijada }),
            ),
          bot(t('extensiones.quitar'), async () => (await di('extension-quita', x.id)) && ver()),
        ),
      ),
      ver_ = quita(t('extensiones.detalles'), () => {
        mas.hidden = !mas.hidden;
        ver_.textContent = mas.hidden ? t('extensiones.detalles') : t('comun.ocultar');
        ver_.ariaExpanded = String(!mas.hidden);
      });
    ver_.ariaExpanded = 'false';
    return [
      fila(
        ico({ icono: x.icono, titulo: x.nombre, url: x.id }),
        txt(
          x.nombre,
          x.fallo
            ? t('extensiones.falloVersion', { fallo: x.fallo, version: x.version })
            : [t('extensiones.version', { version: x.version }), x.descripcion].filter(Boolean).join(' · '),
        ),
        ver_,
        el('input', {
          type: 'checkbox',
          className: 'i',
          checked: x.activa,
          ariaLabel: t('extensiones.usar', { nombre: x.nombre }),
          onchange: e => haz('extension-activa', { id: x.id, si: e.target.checked }),
        }),
      ),
      x.sobra && fila(txt(x.sobra, t('extensiones.puedesQuitarla'), 1)),
      x.espera &&
        fila(
          txt(
            t('extensiones.pideMas', { version: x.espera.version }),
            t('extensiones.podra', { permisos: x.espera.puede.join('. ') }),
            1,
          ),
          bot(t('comun.actualizar'), () => haz('extension-sube', x.id)),
        ),
      mas,
    ];
  };
  return [
    lista.length ? el('section', {}, ...lista.map(una)) : nada(t('extensiones.vacio')),
    el(
      'section',
      {},
      fila(txt('Chrome Web Store', t('extensiones.tiendaNota'), 1), botonTienda()),
      fila(
        txt(t('extensiones.actualizaciones'), t('extensiones.actualizacionesNota'), 1),
        bot(t('extensiones.buscarAhora'), () => haz('extensiones-al-dia')),
      ),
      fila(
        txt(t('extensiones.carpeta'), t('extensiones.carpetaNota'), 1),
        bot(t('comun.elegir'), () => haz('extension-carpeta')),
      ),
    ),
    el('p', {
      className: 'nota',
      textContent: t('extensiones.nota'),
    }),
  ];
});
