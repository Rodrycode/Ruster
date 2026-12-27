// Las fijadas vuelven aunque no se siga donde se dejó, y las demás se pueden recuperar.
const p = (x, mas) => ({ url: `http://web.test:1/${x}`, titulo: x.toUpperCase(), ...mas });
process.env.SAVED = JSON.stringify({
  restaurar: false,
  sesion: [
    { actual: 0, grupos: [], pestanas: [p('a', { fijada: true }), p('b')] },
    { actual: 0, grupos: [], pestanas: [p('c', { fijada: true }), p('d'), p('e')] },
  ],
});
require('./harness')(async ({ R, ok, dor, hasta, pag }) => {
  const como = () =>
    R(() =>
      [...R.V.ventanas].map(v =>
        v.pestanas.map(p => (p.fijada ? '!' : '') + p.url.slice(-1) + (p.vista ? '+' : '')).join(' '),
      ),
    );
  ok(
    'una ventana, con las dos fijadas dormidas y el inicio delante',
    (await como()).join('|') === '!a !c /+',
    await como(),
  );
  const i = await pag('ruster://inicio');
  await i.click('#r');
  ok(
    'las demás se recuperan, cada ventana en la suya',
    await hasta(async () => (await como()).join('|').replace(/\+/g, '') === '!a !c / b|d e'),
    await como(),
  );
  await dor(400);
  ok(
    'sin repetir las fijadas',
    await R(() => [...R.V.ventanas].flatMap(v => v.pestanas).filter(p => p.fijada).length === 2),
  );
  // En Mac se cierra todo y se vuelve a abrir desde el Dock.
  if (process.platform === 'darwin') {
    await R(() => R.cierra([...R.V.ventanas][1]));
    await R(() => R.cierra([...R.V.ventanas][0]));
    await R(({ app }) => app.emit('activate'));
    ok(
      'al volver desde el Dock, también',
      await hasta(async () => (await como()).join('|').replace(/\+/g, '') === '!a !c /'),
      await como(),
    );
  }
});
