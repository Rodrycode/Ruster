document.getElementById('nombre').textContent = decodeURIComponent(location.hash.slice(1));
document.getElementById('cierra').onclick = () => ruster.di('cierra-lateral');
addEventListener('contextmenu', e => e.preventDefault());
