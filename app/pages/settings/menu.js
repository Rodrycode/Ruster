// El menú de Ajustes. Va el último: necesita que las secciones ya estén apuntadas.
const menu = el(
  'nav',
  { ariaLabel: 'Secciones de Ajustes' },
  SECCIONES.map(s => el('a', { href: '#' + s.id, textContent: s.titulo })),
);
document.querySelector('aside a.si').after(menu);
/// Sin sección en la dirección, o con una que no existe, la primera.
const actual = () => SECCIONES.find(s => '#' + s.id === location.hash) || SECCIONES[0];
addEventListener('hashchange', () => {
  scrollTo(0, 0);
  ver();
});
pagina(async () => {
  const s = actual();
  SECCIONES.forEach((x, i) => {
    menu.children[i].classList.toggle('si', x === s);
    x === s ? (menu.children[i].ariaCurrent = 'page') : menu.children[i].removeAttribute('aria-current');
  });
  return [el('h2', { textContent: s.titulo }), s.f(await di('ajustes'))];
});
