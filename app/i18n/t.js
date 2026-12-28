// `t('clave', { datos })`: los textos de Ruster en el idioma elegido. Es el mismo archivo en el proceso principal, en la barra y el panel
// (con <script>) y en las páginas ruster:// (lo mete pages/serve.js). Da siempre texto sin más: se pone con textContent, nunca como HTML.
const haceT = () => {
  let textos = {},
    plural = new Intl.PluralRules('es');
  /// Un hueco sin su dato se queda a la vista. Los números salen con los puntos de cada idioma; lo que venga de una web, tal cual.
  const valor = (hueco, k, datos) => {
      const v = datos && Object.hasOwn(datos, k) ? datos[k] : hueco;
      return typeof v === 'number' ? t.numero(v) : v;
    },
    /// Los que cambian con la cantidad llevan una forma por cada caso de Intl.PluralRules, y se elige con `n`.
    forma = (clave, datos) => {
      const x = Object.hasOwn(textos, clave) ? textos[clave] : null;
      if (x === null) console.error('Falta el texto', clave);
      return typeof x === 'object' && x ? (x[plural.select(+datos?.n || 0)] ?? x.other) : (x ?? clave);
    };
  /// De una vez: lo que haya dentro de un dato no se vuelve a mirar, aunque lleve llaves.
  const t = (clave, datos) => forma(clave, datos).replace(/\{(\w+)\}/g, (hueco, k) => valor(hueco, k, datos));
  /// Lo mismo en trozos, para meter un elemento en mitad de la frase: `p.append(...t.partes('clave', { web: enlace }))`.
  t.partes = (clave, datos) =>
    forma(clave, datos)
      .split(/(\{\w+\})/)
      .filter(Boolean)
      .map(x => (/^\{\w+\}$/.test(x) ? valor(x, x.slice(1, -1), datos) : x));
  t.numero = (n, como) => n.toLocaleString(t.locale, como);
  t.fecha = (f, como) => new Date(f).toLocaleDateString(t.locale, como);
  t.hora = (f, como = { hour: '2-digit', minute: '2-digit' }) => new Date(f).toLocaleTimeString(t.locale, como);
  /// El día y la hora: «27 de diciembre, 18:30».
  t.momento = (f, como = { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) =>
    new Date(f).toLocaleString(t.locale, como);
  t.compara = (a, b, como) => a.localeCompare(b, t.locale, como);
  /// Lo que ya viene escrito en el HTML: `data-t` es el texto, y `data-t-title`, `data-t-aria-label` o `data-t-placeholder`, su atributo.
  t.enHTML = raiz => {
    for (const e of raiz.querySelectorAll('[data-t], [data-t-title], [data-t-aria-label], [data-t-placeholder]'))
      for (const { name, value } of [...e.attributes]) {
        if (name === 'data-t') e.textContent = t(value);
        else if (name.startsWith('data-t-')) e.setAttribute(name.slice(7), t(value));
      }
  };
  t.pon = x => {
    textos = x.textos;
    t.idioma = x.idioma;
    t.locale = x.locale;
    plural = new Intl.PluralRules(x.locale);
  };
  t.idioma = t.locale = 'es';
  return t;
};
if (typeof module === 'object') module.exports = haceT;
else {
  const t = (globalThis.t = haceT());
  // La barra y el panel los traen en su preload; en las páginas ruster:// los pone serve.js justo delante.
  const suyos = globalThis.ruster?.textos || globalThis.textosDeRuster;
  if (suyos) t.pon(suyos);
  document.documentElement.lang = t.idioma;
  t.enHTML(document);
}
