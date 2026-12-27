// Mirar qué micrófonos y cámaras hay desde un documento oculto cerraba Ruster.
const M = navigator.mediaDevices;
Promise.all([M.enumerateDevices(), M.getUserMedia({ audio: true }).catch(e => e.name)]).then(([l, e]) =>
  chrome.runtime.sendMessage(['oculto', l.length, e, typeof chrome.storage]),
);
