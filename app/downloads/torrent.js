'use strict';
// Torrents: arranca su motor cuando hace falta, lo cierra cuando sobra y deja cada archivo terminado en su sitio.
const { app, utilityProcess } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  D = require('../storage/data'),
  { t } = require('../i18n');
const oyen = new Map();
let motor,
  reloj,
  numero = 1;
const carpeta = () => path.join(D.carpeta(), 'torrents'),
  archivo = (h, x) => path.join(carpeta(), h + x);
const esMagnet = u => /^magnet:\?/i.test(u) && /[?&]xt(\.\d+)?=urn:btih:([0-9a-f]{40}|[a-z2-7]{32})(&|$)/i.test(u);
const esArchivo = b => b.length > 20 && b.length < 3e7 && b[0] === 0x64 && b.includes('4:info');

function proceso() {
  clearTimeout(reloj);
  if (motor) return motor;
  const m = (motor = utilityProcess.fork(path.join(__dirname, 'torrent-engine.js'), [], {
    serviceName: t('torrent.servicio'),
    stdio: 'ignore',
  }));
  m.on('message', x => {
    oyen.get(x.id)?.(x);
  });
  m.on('exit', () => {
    if (motor !== m) return;
    motor = null;
    for (const [id, f] of [...oyen]) f({ id, que: 'error', texto: 'motor' });
  });
  return m;
}
const manda = m => proceso().postMessage(m);
/// Sin nada que hacer durante un minuto, se cierra: no gasta memoria ni queda nada escuchando.
const deja = id => {
  oyen.delete(id);
  clearTimeout(reloj);
  if (!oyen.size)
    reloj = setTimeout(() => {
      if (!oyen.size) para();
    }, 60e3);
};
const para = () => {
  const m = motor;
  motor = null;
  if (m) {
    try {
      m.postMessage({ o: 'fin' });
    } catch {}
    setTimeout(() => m.kill(), 800);
  }
};

const claro = e =>
  /metadata|identifier|missing required|bencode|decode|not a/i.test(e)
    ? t('torrent.danado')
    : /ENOSPC|no space/i.test(e)
      ? t('comun.sinSitio')
      : /EACCES|EPERM|EROFS/.test(e)
        ? t('torrent.carpeta')
        : /duplicate/i.test(e)
          ? t('torrent.repetido')
          : e === 'motor'
            ? t('torrent.cortada')
            : t('torrent.noSePuede', { motivo: e.slice(0, 120) });
/// Mira qué lleva. `dato` es un enlace magnet o lo leído de un .torrent. Devuelve `{ promesa, cancela }`.
function mira(dato) {
  const id = numero++,
    dir = fs.mkdtempSync(path.join(app.getPath('temp'), 'ruster-t-'));
  let fin;
  const limpia = () => fs.rm(dir, { recursive: true, force: true }, () => {});
  const promesa = new Promise((si, no) => {
    fin = no;
    oyen.set(id, m => {
      if (m.que === 'ficha') si({ id, dir, ...m });
      if (m.que === 'error') {
        deja(id);
        limpia();
        no(Object.assign(Error(claro(m.texto)), { claro: true }));
      }
    });
  });
  promesa.catch(() => {});
  manda({ o: 'mira', id, dir, dato });
  return {
    id,
    promesa,
    cancela: () => {
      if (oyen.has(id)) {
        manda({ o: 'suelta', id });
        deja(id);
      }
      limpia();
      fin(Object.assign(Error('cancelada'), { cancelada: true }));
    },
  };
}
/// Lo que falta por bajar va en una carpeta oculta junto al destino; al acabar se cambia de nombre, que es instantáneo.
/// `f`: { id?, hash, nombre, torrent, elegidos, archivos }. `avisa` recibe cómo va. Devuelve los mandos.
function baja(f, destino, libre, avisa) {
  const id = f.id || numero++,
    dir = path.join(destino, '.ruster-' + f.hash.slice(0, 12)),
    bits = f.guarda ? archivo(f.hash, '.bits') : path.join(app.getPath('temp'), 'ruster-' + f.hash + '.bits');
  let parada = false;
  const borra = () => {
    fs.rmSync(bits, { force: true });
    fs.rmSync(archivo(f.hash, '.torrent'), { force: true });
  };
  const oye = m => {
    if (m.que === 'va') return avisa(m);
    if (m.que === 'error') {
      deja(id);
      return avisa({ que: 'error', texto: claro(m.texto) });
    }
    if (m.que === 'hecho') {
      deja(id);
      try {
        const ruta = coloca(f, dir, destino, libre);
        borra();
        avisa({ que: 'hecho', ruta, total: m.total });
      } catch (e) {
        avisa({ que: 'error', texto: claro(e.message) });
      }
    }
  };
  const arranca = () => {
    parada = false;
    D.crea(dir);
    if (f.dir) {
      const t = f.dir;
      f.dir = null;
      setTimeout(() => fs.rm(t, { recursive: true, force: true }, () => {}), 4000);
    }
    oyen.set(id, oye);
    manda({ o: 'baja', id, torrent: f.torrent, dir, elegidos: f.elegidos, bits });
  };
  /// El motor avisa cuando ha soltado los archivos: borrarlos antes los volvería a crear.
  const suelta = luego => {
    parada = true;
    if (!oyen.has(id) || !motor) {
      deja(id);
      return luego?.();
    }
    oyen.set(id, m => {
      if (m.que === 'suelto' || m.que === 'error') {
        if (oyen.get(id)) deja(id);
        luego?.();
      }
    });
    manda({ o: 'suelta', id });
  };
  if (f.guarda) {
    D.crea(carpeta(), 0o700);
    fs.writeFileSync(archivo(f.hash, '.torrent'), f.torrent, { mode: 0o600 });
  }
  return {
    arranca,
    pausa: () => suelta(),
    sigue: arranca,
    parada: () => parada,
    quita: () =>
      suelta(() => {
        borra();
        fs.rm(dir, { recursive: true, force: true }, () => {});
      }),
  };
}
/// Saca de la carpeta oculta lo elegido. De los que no se eligieron quedan trozos, porque comparten bloque con sus vecinos: se borran.
function coloca(f, dir, destino, libre) {
  const si = new Set(f.elegidos.map(i => limpia(f.archivos[i].nombre)));
  const ve = (d, r) => {
    for (const x of fs.readdirSync(d, { withFileTypes: true })) {
      const y = path.join(d, x.name),
        z = r ? r + '/' + x.name : x.name;
      if (x.isDirectory()) {
        ve(y, z);
        if (!fs.readdirSync(y).length) fs.rmdirSync(y);
      } else if (!si.has(z)) fs.rmSync(y);
    }
  };
  if (f.elegidos.length < f.archivos.length) ve(dir, '');
  const [n] = fs.readdirSync(dir);
  if (!n) throw Error('vacío');
  const ruta = libre(path.join(destino, n));
  fs.renameSync(path.join(dir, n), ruta);
  fs.rmSync(dir, { recursive: true, force: true });
  return ruta;
}
/// Como lo escribe el motor en el disco: sin los signos que Windows no admite en el nombre del archivo.
const limpia = n => {
  const l = n.split(/[\\/]/);
  l.push(l.pop().replace(/[<>:"/\\|?*\u0000-\u001F]/g, ''));
  return l.join('/');
};
const guardado = h => {
  try {
    return fs.readFileSync(archivo(h, '.torrent'));
  } catch {
    return null;
  }
};
module.exports = { esMagnet, esArchivo, mira, baja, para, guardado, claro };
