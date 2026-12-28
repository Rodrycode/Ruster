// Seguir donde lo dejé con dos ventanas: cada una con sus pestañas, sus grupos y su sitio.
const g = { id: 'g1', nombre: 'Viaje', color: '#82b596', plegado: true },
  p = (x, mas) => ({ url: `http://web.test:1/${x}`, titulo: x.toUpperCase(), ...mas });
process.env.SAVED = JSON.stringify({
  restaurar: true,
  sesion: [
    {
      ancho: 900,
      alto: 640,
      x: 60,
      y: 60,
      maximizada: false,
      actual: 1,
      grupos: [],
      pestanas: [p('a', { fijada: true }), p('b')],
    },
    {
      ancho: 800,
      alto: 600,
      x: 90000,
      y: 90000,
      maximizada: false,
      actual: 0,
      grupos: [g],
      pestanas: [p('c'), p('d', { grupo: 'g1' }), p('e', { grupo: 'g1' })],
    },
  ],
});
require('./harness')(async ({ R, ok, dor, hasta }) => {
  const como = () =>
    R(() =>
      [...R.V.ventanas].map(v => ({
        l: v.pestanas
          .map(p => (p.fijada ? '!' : '') + p.url.slice(-1) + (p.grupo ? '*' : '') + (p === v.actual ? '<' : ''))
          .join(' '),
        g: v.grupos.map(g => [g.nombre, g.color, g.plegado].join()).join(),
        vivas: v.pestanas.filter(p => p.vista).length,
        b: v.w.getNormalBounds(),
      })),
    );
  await hasta(async () => (await como()).length === 2);
  const [a, b] = await como();
  ok('la primera, con su fijada y la que se veía', a.l === '!a b<', a);
  ok('la segunda, con su grupo plegado', b?.l === 'c< d* e*' && b.g === 'Viaje,#82b596,true', b);
  ok('solo se carga la que se ve', a.vivas === 1 && b?.vivas === 1);
  ok('con su tamaño', Math.abs(a.b.width - 900) < 3 && Math.abs(b.b.width - 800) < 3, [a.b, b.b]);
  ok('la que estaba en una pantalla que ya no está, a la vista', b.b.x < 5000 && b.b.y < 5000, b.b);
  const guardada = () =>
    R(() =>
      R.D.datos()
        .sesion.map(v => v.pestanas.map(p => p.url.slice(-1)).join(''))
        .join('|'),
    );
  // Al salir se cierran una a una, y tienen que quedar las dos.
  await R(({ app }) => app.emit('before-quit', {}));
  await R(() => R.cierra([...R.V.ventanas][0]));
  await dor(400);
  ok('al salir quedan guardadas las dos', (await guardada()) === 'ab|cde', await guardada());
  // Si una no se deja cerrar, se sigue como si nada.
  await R(() => {
    R.V.Ventana.alQuedarse();
    [...R.V.ventanas][0].elige([...R.V.ventanas][0].pestanas[1]);
    [...R.V.ventanas][0].pliega('g1');
  });
  await dor(300);
  ok('si al final no se sale, se vuelve a apuntar', (await guardada()) === 'cde', await guardada());
});
