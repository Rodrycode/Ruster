// Con Ruster ya abierto: --incognito, --tor y --privada, con dirección y sin ella.
require('./harness')(async ({ R, ok, dor, U }) => {
  const segunda = l =>
      R(({ app }, l) => {
        app.emit('second-instance', {}, ['ruster', ...l], '/');
      }, l),
    ult = () =>
      R(() => {
        const l = [...R.V.ventanas],
          v = l.at(-1);
        return { n: l.length, tor: !!v.tor, privada: !!v.privada, l: v.pestanas.map(p => p.url) };
      });
  for (const [l, tor, priv, u] of [
    [['--incognito'], 0, 1, 'ruster://inicio/'],
    [['--privada'], 0, 1, 'ruster://inicio/'],
    [['--tor'], 1, 1, 'ruster://inicio/'],
    [[], 0, 0, 'ruster://inicio/'],
    [['--incognito', U + '/dos'], 0, 1, U + '/dos'],
  ]) {
    await segunda(l);
    await dor(900);
    const x = await ult();
    ok('ruster ' + l.join(' '), x.n === 2 && x.tor === !!tor && x.privada === !!priv && x.l.join() === u, x);
    await R(() => R.cierra([...R.V.ventanas].at(-1)));
    await dor(300);
  }
});
