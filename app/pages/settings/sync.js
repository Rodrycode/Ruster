// Sincronizar con otros equipos: activarlo, unirse con la frase y ver cómo va.
seccion('sincronizar', 'Sincronizar', () => {
  const caja = el('div'),
    AVISOS = {
      falta:
        'La carpeta no está. ¿Falta conectar el disco o abrir el programa de la nube? Lo de este equipo no se pierde: se juntará cuando vuelva',
      colgada: 'La carpeta no responde. Se vuelve a intentar sola, y lo de este equipo no se pierde',
      permiso: 'En la carpeta no se puede escribir',
      lleno: 'No queda sitio en la carpeta',
      fallo: 'No se ha podido sincronizar. Se vuelve a intentar solo',
      grande: 'Hay demasiadas cosas para un solo archivo',
      nuevo: 'usa un Ruster más nuevo. Actualiza este para recibir lo suyo',
      malo: 'ha dejado un archivo a medias o dañado. No se usa, y no cambia nada de lo que tienes',
      viejo: 'tiene en la carpeta una copia antigua. No deshace nada',
      frase: 'usa otra frase. Si la has cambiado en él, escríbela aquí; si la has cambiado aquí, en él',
      grupo: 'no es de este grupo. Se deja aparte',
    },
    hace = t => (t ? new Date(t).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' }) : 'Todavía no'),
    dice = a =>
      (['falta', 'colgada', 'permiso', 'lleno', 'fallo', 'grande'].includes(a.que)
        ? ''
        : `${a.quien || 'Otro equipo'} `) + AVISOS[a.que];
  let espera;
  /// La frase, para apuntarla. `nueva`: hay que escribirla en los demás.
  const laFrase = (frase, nueva) =>
    el(
      'section',
      { className: 'frase' },
      fila(
        el('p', { className: 'palabras', textContent: frase }),
        bot('Copiar', () => (di('sincro-copia'), avisa('Copiada. Se borra del portapapeles en un minuto'))),
      ),
      fila(
        txt(
          'Apúntala en un sitio seguro',
          (nueva
            ? 'Escríbela en tus demás equipos para que sigan sincronizando. '
            : 'Hace falta para unir otro equipo. ') +
            'Quien la tenga puede leer lo que hay en la carpeta. Si la pierdes y no te queda ningún equipo con ella, no se puede recuperar',
          1,
        ),
        bot('Hecho', () => pinta()),
      ),
    );
  /// Lo que tarda se dice, y mientras no se puede pulsar otra vez.
  const mientras = async (b, f) => {
    b.disabled = true;
    try {
      return await f();
    } finally {
      b.disabled = false;
    }
  };
  const pideFrase = (titulo, dice, boton, f) => {
    const campo = el('input', {
        type: 'text',
        autocomplete: 'off',
        spellcheck: false,
        placeholder: 'Las ocho palabras',
        ariaLabel: titulo,
      }),
      b = el('button', { className: 'b', textContent: boton });
    return el(
      'form',
      {
        className: 'f',
        onsubmit: e => {
          e.preventDefault();
          mientras(b, () => f(campo.value));
        },
      },
      txt(titulo, dice, 1),
      campo,
      b,
    );
  };
  const QUE = txt(
    'Se sincronizan las columnas, los marcadores y los ajustes de aspecto y de uso',
    'No salen de este equipo las contraseñas, las passkeys, las cookies, los permisos, las carpetas de descarga, la VPN, el proxy ni los marcadores de webs de Acceso privado',
    1,
  );
  const alVolver = d =>
    d.antes > 0 &&
    fila(
      txt(
        'Volver a como estaba',
        `Las columnas, los marcadores y los ajustes del ${hace(d.antes)}, antes de sincronizar`,
        1,
      ),
      bot('Volver', async () => {
        await di('sincro-vuelve', 'antes');
        pinta();
      }),
    );
  const apagado = d => [
    el(
      'section',
      {},
      fila(
        txt(
          'Las mismas columnas, marcadores y ajustes en todos tus equipos',
          'Sin cuentas ni servidores de Ruster: por una carpeta que se vea desde todos, de la nube, de la red o de un disco. Lo que se deja en ella va cifrado',
          1,
        ),
      ),
      fila(QUE),
      d.posible
        ? fila(
            txt('Empezar en este equipo', 'Eliges la carpeta y Ruster te da una frase'),
            bot('Elegir carpeta', async e => {
              const r = await mientras(e.target, () => di('sincro-activa'));
              if (!r) return;
              if (r.mal) return avisa(r.mal);
              pinta(r.frase);
            }),
          )
        : fila(txt('Aquí no se puede', 'Este equipo no tiene un llavero donde guardar la frase', 1)),
      d.posible &&
        pideFrase(
          'Unir este equipo a otro',
          'Con la frase que te dio el otro y su misma carpeta',
          'Unir',
          async frase => {
            const r = await di('sincro-une', frase);
            if (!r) return;
            avisa(r.mal || 'Este equipo ya está sincronizado');
            if (!r.mal) pinta();
          },
        ),
      alVolver(d),
    ),
  ];
  const encendido = (d, frase, nueva) => [
    frase && laFrase(frase, nueva),
    d.avisos.length > 0 && el('section', { className: 'ojo' }, ...d.avisos.map(a => fila(txt(dice(a), '', 1)))),
    d.avisos.some(a => a.que === 'frase') &&
      el(
        'section',
        {},
        pideFrase('La frase nueva', 'La que diera el equipo en el que se cambió', 'Usarla', async f => {
          const mal = await di('sincro-pon-frase', f);
          avisa(mal || 'Vuelve a estar sincronizado');
          if (!mal) pinta();
        }),
      ),
    d.borrado &&
      el(
        'section',
        {},
        fila(
          txt(
            'Otro equipo ha quitado muchas páginas a la vez',
            `El ${hace(d.borrado)}. Si no querías, se pueden recuperar`,
            1,
          ),
          bot('Recuperar', async () => {
            await di('sincro-vuelve', 'borrado');
            pinta();
          }),
          quita('Está bien así', async () => {
            await di('sincro-olvida');
            pinta();
          }),
        ),
      ),
    el(
      'section',
      {},
      fila(
        txt('Última vez', hace(d.ultima)),
        bot('Sincronizar ahora', async e => {
          await mientras(e.target, () => di('sincro-ya'));
          pinta();
        }),
      ),
      fila(
        txt('Carpeta', d.carpeta),
        bot('Abrir', () => di('sincro-carpeta')),
      ),
      fila(QUE),
      fila(
        txt(
          'También el historial',
          d.borraHistorial
            ? 'No se puede mientras se borre al cerrar Ruster'
            : 'Las páginas de los últimos 90 días. Lo que borres se borra en todos. Lo privado y Acceso privado, nunca',
          1,
        ),
        el('input', {
          type: 'checkbox',
          className: 'i',
          checked: d.historial && !d.borraHistorial,
          disabled: d.borraHistorial,
          ariaLabel: 'También el historial',
          onchange: e => di('sincro-historial', e.target.checked),
        }),
      ),
    ),
    el(
      'section',
      {},
      fila(
        txt('Este equipo', 'Con este nombre lo ven los demás'),
        el('input', {
          type: 'text',
          maxLength: 60,
          value: d.nombre,
          ariaLabel: 'Nombre de este equipo',
          onchange: e => di('sincro-nombre', e.target.value),
        }),
      ),
      ...d.equipos.map(x =>
        fila(
          txt(x.nombre || 'Equipo desconocido', x.t ? `Última vez: ${hace(x.t)}` : 'No se puede leer lo suyo'),
          quita('Quitar', async () => {
            const r = await di('sincro-quita', x.id);
            if (r) pinta(r.frase, true);
          }),
        ),
      ),
      !d.equipos.length &&
        fila(txt('Ningún otro equipo todavía', 'En el otro: Ajustes > Sincronizar > Unir este equipo a otro', 1)),
    ),
    el(
      'section',
      {},
      fila(
        txt('La frase', 'Para unir otro equipo'),
        bot('Ver', async () => pinta(await di('sincro-frase'))),
        bot('Cambiar', async e => {
          const r = await mientras(e.target, () => di('sincro-cambia-frase'));
          if (r) pinta(r.frase, true);
        }),
      ),
      alVolver(d),
      fila(
        txt('Dejar de sincronizar este equipo', 'Lo que tienes se queda'),
        quita('Dejar', async () => {
          await di('sincro-apaga');
          pinta();
        }),
      ),
    ),
  ];
  async function pinta(frase, nueva) {
    clearTimeout(espera);
    const d = await di('sincro');
    caja.replaceChildren(...(d.activo ? encendido(d, frase, nueva) : apagado(d)).filter(Boolean));
    // Se pone al día sola, sin pisar lo que se esté leyendo o escribiendo.
    const sigue = () => {
      if (!caja.isConnected) return;
      if (document.hidden || caja.contains(document.activeElement) || caja.querySelector('.frase'))
        espera = setTimeout(sigue, 5000);
      else pinta();
    };
    if (d.activo) espera = setTimeout(sigue, 15000);
  }
  pinta();
  return caja;
});
