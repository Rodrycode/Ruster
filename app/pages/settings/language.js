// El idioma de Ruster, en General. No sale hasta que estén todos los textos: `mandos.listo` en i18n/index.js.
/// Se elige aquí y vale al reiniciar: Chromium solo lo lee al arrancar.
function filaIdioma(d) {
  if (!d.idiomas) return null;
  const elegido = d.idioma || t.idioma,
    espera = elegido !== t.idioma;
  return fila(
    txt(t('idioma.titulo'), espera ? t('idioma.alReiniciar') : '', 1),
    espera && bot(t('reiniciar.si'), () => di('reinicia')),
    el(
      'select',
      {
        ariaLabel: t('idioma.titulo'),
        onchange: async e => {
          await di('idioma', e.target.value);
          await ver();
        },
      },
      // Cada uno con su nombre, para encontrar el tuyo aunque no entiendas el que está puesto.
      Object.entries(d.idiomas).map(([value, textContent]) =>
        el('option', { value, textContent, lang: value, selected: value === elegido }),
      ),
    ),
  );
}
