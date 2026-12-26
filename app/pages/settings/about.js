// La versión.
seccion('acerca', 'Acerca de', d => {
  return el(
    'section',
    {},
    fila(
      txt(
        `Ruster ${d.version}`,
        `Motor Chromium ${d.chromium}. Escudo con el motor de Brave (adblock-rust) y las listas de EasyList, uBlock Origin y Brave.`,
        1,
      ),
    ),
  );
});
