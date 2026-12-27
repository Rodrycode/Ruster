// Vídeo flotante: qué vídeo hay a la vista y sacarlo a su ventana. Va en el mundo aparte: la página no nota nada hasta que se pide.
{
  const ANCHO = 200,
    ALTO = 110;
  /// También los que van dentro de un componente. Buscarlos ahí cuesta más: solo si fuera no hay ninguno.
  const dentro = r => [
    ...r.querySelectorAll('video'),
    ...[...r.querySelectorAll('*')].flatMap(e => (e.shadowRoot ? dentro(e.shadowRoot) : [])),
  ];
  const todos = () => {
    const l = [...document.querySelectorAll('video')];
    return l.length ? l : dentro(document);
  };
  const area = v => {
    const r = v.getBoundingClientRect();
    return r.width * r.height;
  };
  /// Con imagen, de buen tamaño y sin esconder: los anuncios que tapa el escudo no cuentan.
  const vale = v => {
    const r = v.getBoundingClientRect();
    return (
      v.videoWidth > 0 &&
      r.width >= ANCHO &&
      r.height >= ALTO &&
      v.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    );
  };
  const mayor = l => l.sort((a, b) => area(b) - area(a))[0];
  /// Lo que llega cifrado (DRM), también si solo es sonido: a eso no se le ponen subtítulos.
  const protegido = () => [...todos(), ...document.querySelectorAll('audio')].some(x => x.mediaKeys);
  let dicho = '0 false false',
    reloj = null,
    bajo = null;
  /// Se cuenta solo si cambia. Mientras haya uno se vuelve a mirar: si la página lo quita, nadie avisa.
  const mira = () => {
    const v = mayor(todos().filter(x => !x.paused && !x.ended && vale(x))),
      x = { area: v ? Math.round(area(v)) : 0, flota: !!document.pictureInPictureElement, drm: protegido() },
      t = `${x.area} ${x.flota} ${x.drm}`;
    if (t !== dicho) ipcRenderer.send('video', x);
    dicho = t;
    if (!x.area && !x.flota) {
      clearInterval(reloj);
      reloj = null;
    } else reloj ||= setInterval(mira, 2000);
  };
  const saca = async v => {
    // La página puede prohibirlo; aquí manda quien lo ha pedido. Al volver se deja como estaba: ponerlo antes lo cerraría.
    const prohibido = v.disablePictureInPicture,
      deja = () => {
        if (prohibido) v.disablePictureInPicture = true;
      };
    if (prohibido) v.disablePictureInPicture = false;
    try {
      await v.requestPictureInPicture();
      v.addEventListener(
        'leavepictureinpicture',
        () => {
          deja();
          mira();
        },
        { once: true },
      );
    } catch {
      deja();
      ipcRenderer.send('video', { mal: true });
    }
    mira();
  };
  ipcRenderer.on('video', (_, o) => {
    if (o === 'mira') {
      mira();
      setTimeout(mira, 1000); // Recién empezado puede no tener aún su tamaño.
    } else if (o === 'vuelve') document.exitPictureInPicture().catch(() => {});
    else {
      const v = o === 'bajo' ? bajo?.deref() : mayor(todos().filter(x => !x.paused && !x.ended && vale(x)));
      v ? saca(v) : ipcRenderer.send('video', { mal: true });
    }
  });
  // Casi todas las webs ponen sus botones encima del vídeo, y el menú no se entera de que está debajo.
  addEventListener(
    'mousedown',
    e => {
      if (!e.isTrusted || !(e.button === 2 || (e.button === 0 && e.ctrlKey))) return;
      const v = mayor(
        todos().filter(x => {
          const r = x.getBoundingClientRect();
          return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && vale(x);
        }),
      );
      bajo = v ? new WeakRef(v) : null;
      ipcRenderer.send('video', { bajo: !!v });
    },
    true,
  );
}
