document.getElementById('si').onclick = () => ruster.di('rota-recarga');
document.getElementById('no').onclick = () => ruster.di('rota-no');
addEventListener('keydown', e => {
  if (e.key === 'Escape') ruster.di('rota-no');
});
addEventListener('contextmenu', e => e.preventDefault());
