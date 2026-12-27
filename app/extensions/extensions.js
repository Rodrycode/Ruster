'use strict';
// Las extensiones de Chrome: instalarlas desde la Web Store, cargarlas al arrancar, apagarlas, quitarlas y ponerlas al día.
// Electron no las recuerda: cada vez hay que cargarlas. Solo en la sesión normal; en incógnito y con Tor no las admite.
// Lo que falta de `chrome.*` lo pone electron-chrome-extensions (generated/), y aquí se le recorta lo que dejaría pasar de más.
const { app, ipcMain, nativeImage, session } = require('electron');
const fs = require('fs'),
  path = require('path');
const D = require('../storage/data'),
  S = require('../windows/shared'),
  X = require('./crx'),
  Q = require('./permissions'),
  A = require('./api'),
  B = require('./ad-blockers'),
  { t } = require('../i18n');

const TIENDA = 'https://chromewebstore.google.com',
  SERVICIO = 'https://clients2.google.com/service/update2/crx',
  DIA = 864e5,
  ID = /^[a-p]{32}$/;
/// El motor de Windows 7 es demasiado antiguo.
const posible = parseInt(process.versions.electron, 10) >= 35;
const lista = () => (Array.isArray(D.datos().extensiones) ? D.datos().extensiones : (D.datos().extensiones = [])),
  busca = id => lista().find(x => x.id === id),
  carpeta = (...x) => path.join(app.getPath('userData'), 'extensiones', ...x),
  sesion = () => session.defaultSession,
  cargada = id => sesion().extensions.getExtension(id),
  donde = x => x.carpeta || carpeta(x.id, x.version);
let api = null,
  listas = Promise.resolve();
const NUEVA = { reason: 'install' },
  instalando = new Set();

// --- arrancar ---
function inicia() {
  if (!posible) return;
  const ses = sesion();
  const { ElectronChromeExtensions } = require('./generated/library');
  ses.registerPreloadScript({
    id: 'ruster-tienda',
    type: 'frame',
    filePath: path.join(__dirname, 'generated/store.preload.js'),
  });
  api = new ElectronChromeExtensions({ session: ses, ...PUENTE });
  recorta(api);
  // Las pestañas que se abrieron antes de esto.
  for (const v of S.ventanas) for (const p of v.pestanas) if (p.vista) pestana(v, p);
  limpiaRestos();
  // De una en una y sin esperarlas: una que falle no frena a Ruster ni a las demás.
  listas = (async () => {
    for (const x of lista()) {
      separa(x);
      if (x.activa) await carga(x);
    }
    S.todas();
  })();
  setTimeout(alDia, 60e3);
  setInterval(alDia, 36e5).unref();
}
/// Hasta la 0.8.2 lo que una extensión guardaba en `storage.sync` iba a parar a `storage.local`. Para que no pierda sus ajustes, la
/// primera vez se le copia al suyo.
function separa(x) {
  if (x.sincro || !x.id) return;
  x.sincro = true;
  const [de, a] = ['Local', 'Sync'].map(n => path.join(app.getPath('userData'), n + ' Extension Settings', x.id));
  try {
    if (fs.existsSync(de) && !fs.existsSync(a))
      fs.cpSync(de, a, { recursive: true, filter: f => path.basename(f) !== 'LOCK' });
  } catch (e) {
    console.error('Ajustes de', x.nombre, e.message);
  }
  D.guardar();
}
async function carga(x) {
  try {
    x.fallo = '';
    // Chrome recuerda los menús que crean: aquí se los encuentran hechos.
    if (Array.isArray(x.menus) && x.id) api.api.contextMenus.menus.set(x.id, new Map(x.menus.map(m => [m.id, m])));
    const e = await sesion().extensions.loadExtension(donde(x), { allowFileAccess: false });
    x.nombre = e.name;
    // Se guarda con el identificador que le da Chromium: el de una carpeta sale de su ruta.
    if (e.id !== x.id && x.carpeta) x.id = e.id;
  } catch (e) {
    console.error('Extensión', x.nombre, e.message);
    x.fallo = t('extensiones.noAbre');
  }
}
const descarga = id => {
  S.Ventana.cierraBurbujas?.(id);
  if (cargada(id)) sesion().extensions.removeExtension(id);
};

// --- lo que piden las extensiones, y hasta dónde se les deja ---
const deVentana = w => [...S.ventanas].find(v => v.w === w);
/// Una dirección que una extensión puede abrir: webs y sus propias páginas. Nunca las de Ruster ni archivos.
const abrible = u => !u || /^(https?|chrome-extension):\/\//i.test(u) || u === 'about:blank';
const PUENTE = {
  async createTab({ url, active, windowId }) {
    if (!abrible(url)) throw Error('Dirección no permitida');
    const v =
      [...S.ventanas].find(v => !v.privada && !v.emergente && v.w.id === windowId) || normal() || new S.Ventana();
    const p = v.nueva(url || undefined, { delante: active !== false });
    return [p.vista.webContents, v.w];
  },
  selectTab(wc, w) {
    const y = !moviendo && S.deWC.get(wc);
    if (y?.p && y.v.w === w && y.v.actual !== y.p) y.v.elige(y.p);
  },
  removeTab(wc) {
    const y = !moviendo && S.deWC.get(wc);
    if (y?.p) y.v.cierra(y.p);
  },
  async createWindow({ url }) {
    const l = [url].flat().filter(Boolean);
    if (!l.every(abrible)) throw Error('Dirección no permitida');
    const v = new S.Ventana();
    if (!l.length) v.nueva();
    for (const u of l) v.nueva(u);
    return v.w;
  },
  async removeWindow(w) {
    deVentana(w)?.w.close();
  },
  /// De las páginas de Ruster no se cuenta ni la dirección ni el título.
  assignTabDetails(d, wc) {
    if (abrible(wc.getURL()) && !wc.getURL().startsWith('view-source:')) return;
    d.url = d.pendingUrl = d.title = '';
    d.favIconUrl = undefined;
  },
  async requestPermissions(e, pide) {
    const v = normal(),
      m = { permissions: pide.permissions || [], host_permissions: pide.origins || [] };
    if (!v?.actual) return false;
    return !!(await v.pide(v.actual, 'extension', {
      titulo: t('extensiones.quiereMas', { nombre: e.name }),
      icono: icono(e.id),
      boton: t('comun.permitir'),
      ...Q.explica(m),
    }));
  },
};
const normal = () => {
  const l = [...S.ventanas].filter(v => !v.privada && !v.emergente);
  return l.find(v => v.w.isFocused()) || l.at(-1);
};
/// La biblioteca no mira en qué webs puede actuar cada una: aquí se comprueba antes de dejarla.
function recorta(x) {
  const h = x.ctx.router.handlers,
    puede = (e, u) =>
      [...(e.manifest.host_permissions || []), ...(x.api.permissions.permissionMap.get(e.id)?.origins || [])].some(p =>
        Q.casa(p, u),
      ),
    antes = (n, f) => {
      const y = h.get(n);
      if (!y) throw Error('La biblioteca de extensiones ha cambiado: falta ' + n);
      const suyo = y.callback;
      y.callback = (ev, ...a) => {
        f(ev, ...a);
        return suyo(ev, ...a);
      };
    },
    no = () => {
      throw Error('No permitido');
    };
  const galletas = e => (e.manifest.permissions || []).includes('cookies') || no();
  for (const n of ['get', 'set', 'remove'])
    antes('cookies.' + n, ({ extension: e }, d) => {
      galletas(e);
      if (!puede(e, d?.url)) no();
    });
  const todas = h.get('cookies.getAll'),
    suyas = todas.callback;
  todas.callback = async (ev, d) => {
    galletas(ev.extension);
    return (await suyas(ev, d)).filter(c =>
      puede(ev.extension, `http${c.secure ? 's' : ''}://${c.domain.replace(/^\./, '')}/`),
    );
  };
  antes('tabs.update', (_, a, b) => {
    if (!abrible((typeof a === 'object' ? a : b)?.url)) no();
  });
  antes('tabs.insertCSS', ({ extension: e }, id) => {
    const t = typeof id === 'number' ? x.ctx.store.getTabById(id) : x.ctx.store.getActiveTabOfCurrentWindow();
    if (!t || !puede(e, t.getURL())) no();
  });
  A.pon(x, { puede, normal, abrible });
  h.get('commands.getAll').callback = ({ extension: e }) =>
    Object.entries(e.manifest.commands || {}).map(([name, c]) => ({
      name,
      description: c.description || '',
      shortcut: propone(c),
    }));
  // Por qué arranca, para su «onInstalled»: recién instalada o actualizada. Se dice una vez. La de una carpeta, al abrirse por
  // primera vez, aún no tiene puesto su identificador.
  const de = e => busca(e.id) || lista().find(y => y.carpeta && !y.id);
  h.set('ruster.motivo', {
    extensionContext: true,
    allowRemote: false,
    callback: ({ extension: e }) => {
      const y = de(e),
        m = y?.motivo || null;
      if (m) {
        delete y.motivo;
        D.guardar();
      }
      return m;
    },
  });
  for (const n of ['create', 'update', 'remove', 'removeAll']) {
    const y = h.get('contextMenus.' + n),
      suyo = y.callback;
    y.callback = (ev, ...a) => {
      const r = suyo(ev, ...a),
        e = de(ev.extension);
      if (e) {
        e.menus = JSON.parse(JSON.stringify([...(x.api.contextMenus.menus.get(ev.extension.id)?.values() || [])]));
        D.guardar();
      }
      return r;
    };
  }
  // Abriría programas del equipo.
  for (const n of ['runtime.connectNative', 'runtime.sendNativeMessage']) antes(n, no);
  // Su icono, su número o su texto han cambiado.
  x.api.browserAction.onUpdate = () => S.todas();
  // La ventanita va dentro de la ventana, no en otra: en Wayland no se podría poner bajo su icono.
  x.api.browserAction.activateClick = ({ extensionId, tabId }) => {
    const y = tabId === undefined ? null : S.deWC.get(x.ctx.store.getTabById(tabId)),
      v = y?.v || normal();
    v?.pulsaExtension(extensionId);
  };
}

// --- lo que cuenta cada ventana ---
let moviendo = false;
const suya = (v, p) => api && !v.privada && p?.vista && !p.vista.webContents.isDestroyed();
function pestana(v, p) {
  if (!suya(v, p) || api.ctx.store.tabs.has(p.vista.webContents)) return;
  // La biblioteca da por elegida cualquiera que se le añade: se le vuelve a decir cuál lo está.
  moviendo = true;
  try {
    api.addTab(p.vista.webContents, v.w);
    const a = v.actual !== p && suya(v, v.actual) && v.actual.vista.webContents;
    if (a && api.ctx.store.tabs.has(a)) api.selectTab(a);
  } finally {
    moviendo = false;
  }
}
function elegida(v, p) {
  if (!suya(v, p)) return;
  const wc = p.vista.webContents;
  if (!api.ctx.store.tabs.has(wc)) pestana(v, p);
  api.selectTab(wc);
}
/// De una ventana a otra: para la biblioteca, se quita y se pone.
function mudada(v, p) {
  if (!suya(v, p)) return;
  moviendo = true;
  try {
    api.removeTab(p.vista.webContents);
  } finally {
    moviendo = false;
  }
  pestana(v, p);
}
const menu = (wc, c) => {
  if (!api || wc.session !== sesion() || !/^https?:/.test(wc.getURL())) return [];
  try {
    return api.getContextMenuItems(wc, c);
  } catch (e) {
    console.error('Menú de las extensiones:', e.message);
    return [];
  }
};

// --- iconos ---
const vistos = new Map();
const mejor = o => {
  const n = Object.keys(o || {})
    .map(Number)
    .filter(x => x > 0)
    .sort((a, b) => a - b);
  return o?.[n.find(x => x >= 32) || n.at(-1)];
};
function imagen(raiz, i) {
  const d = typeof i?.imageData === 'string' ? i.imageData : mejor(i?.imageData),
    r = typeof i?.path === 'string' ? i.path : mejor(i?.path);
  if (typeof d === 'string') {
    // Un dibujo hecho por la extensión, en crudo: ancho, alto y puntos (inject/extensions/build.mjs).
    const [, w, h, b] = /^mapa:(\d+),(\d+),(.+)$/.exec(d) || [],
      c = b && Buffer.from(b, 'base64');
    if (!c || +w > 256 || c.length !== w * h * 4) return d.startsWith('data:image/') ? d : '';
    for (let k = 0; k < c.length; k += 4) {
      const a = c[k + 3] / 255,
        rojo = c[k];
      c[k] = c[k + 2] * a;
      c[k + 1] *= a;
      c[k + 2] = rojo * a;
    }
    return nativeImage.createFromBitmap(c, { width: +w, height: +h }).toDataURL();
  }
  if (typeof r !== 'string') return '';
  const f = path.join(raiz, path.join('/', r)),
    k = f;
  if (!vistos.has(k)) {
    let u = '';
    try {
      if (/\.svg$/i.test(f)) u = 'data:image/svg+xml;base64,' + fs.readFileSync(f).toString('base64');
      else {
        const n = nativeImage.createFromPath(f);
        if (!n.isEmpty()) u = (n.getSize().width > 64 ? n.resize({ width: 64, quality: 'best' }) : n).toDataURL();
      }
    } catch {}
    if (vistos.size > 300) vistos.clear();
    vistos.set(k, u);
  }
  return vistos.get(k);
}
/// El de la extensión, o el que ella ponga en esa pestaña.
function icono(id, tab) {
  const x = busca(id),
    a = api?.api.browserAction.actionMap.get(id),
    raiz = x && donde(x);
  if (!raiz) return '';
  return imagen(raiz, a?.tabs[tab]?.icon) || imagen(raiz, a?.icon) || imagen(raiz, { path: manifiesto(raiz)?.icons });
}
const manifiestos = new Map();
function manifiesto(raiz) {
  if (!manifiestos.has(raiz)) {
    let m = null;
    try {
      m = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.json'), 'utf8').replace(/^\uFEFF/, ''));
    } catch {}
    manifiestos.set(raiz, m);
  }
  return manifiestos.get(raiz);
}
/// Los botones de la barra: las encendidas, en el orden que tengan.
function botones(v) {
  if (!api || v.privada || v.emergente) return null;
  const t = v.actual?.vista?.webContents,
    tab = t && !t.isDestroyed() ? t.id : -1,
    l = lista().filter(x => x.activa && cargada(x.id));
  if (!l.length) return null;
  return l.map(x => {
    const a = api.api.browserAction.actionMap.get(x.id),
      b = { ...a, ...a?.tabs[tab] },
      c = b.color;
    return {
      id: x.id,
      nombre: x.nombre,
      titulo: String(b.title || x.nombre).slice(0, 200),
      fijada: !!x.fijada,
      icono: icono(x.id, tab),
      texto: String(b.text || '').slice(0, 4),
      color: Array.isArray(c)
        ? `rgb(${c
            .slice(0, 3)
            .map(n => n & 255)
            .join()})`
        : /^#[0-9a-f]{3,8}$/i.test(c)
          ? c
          : '',
    };
  });
}
const panelAlPulsar = (id, tab) => (api ? A.panelAlPulsar(cargada(id), tab) : '');
/// Los atajos que propone en su manifiesto. Los de Ruster van antes, y entre dos extensiones, la primera.
const TECLAS = {
  Comma: ',',
  Period: '.',
  Space: ' ',
  Up: 'ArrowUp',
  Down: 'ArrowDown',
  Left: 'ArrowLeft',
  Right: 'ArrowRight',
};
const propone = c => {
  const k = c?.suggested_key;
  return (
    (typeof k === 'string'
      ? k
      : k?.[{ darwin: 'mac', win32: 'windows', linux: 'linux' }[process.platform]] || k?.default) || ''
  );
};
function atajo(v, i) {
  if (!api || v.privada || v.emergente || !v.wc || !(i.control || i.alt || i.meta)) return null;
  for (const x of lista())
    for (const [n, c] of Object.entries((x.activa && cargada(x.id)?.manifest.commands) || {})) {
      const l = propone(c)
          .split('+')
          .map(y => y.trim()),
        t = l.pop(),
        hay = (...y) => y.some(z => l.includes(z)),
        mac = process.platform === 'darwin';
      if (
        !t ||
        i.shift !== hay('Shift') ||
        i.alt !== hay('Alt', 'Option') ||
        i.control !== (mac ? hay('MacCtrl') : hay('Ctrl')) ||
        i.meta !== (mac && hay('Command', 'Ctrl')) ||
        !(i.code === 'Key' + t || i.code === 'Digit' + t || i.key === (TECLAS[t] || t))
      )
        continue;
      return () => {
        if (/^_execute_(browser_|page_)?action$/.test(n)) return v.pulsaExtension(x.id);
        A.toca(x.id, v.wc);
        api.ctx.router.sendEvent(x.id, 'commands.onCommand', n, api.ctx.store.tabDetailsCache.get(v.wc.id));
      };
    }
  return null;
}
/// Solo una página suya: una web ahí parecería parte de Ruster.
const ventanita = (id, tab) => {
  const u = api ? api.api.browserAction.getPopupUrl(id, tab) || '' : '';
  return u.startsWith(`chrome-extension://${id}/`) ? u : '';
};
/// Pulsar una que no tiene ventanita: se le avisa.
const avisaPulsada = (id, tab) =>
  api.ctx.router.sendEvent(id, 'browserAction.onClicked', api.ctx.store.tabDetailsCache.get(tab));

// --- instalar ---
/// Los nombres que lleva dentro: primero en el idioma de Ruster, luego el suyo y en inglés.
function nombres(m, lee) {
  const k = /^__MSG_(.+)__$/.exec(m.name || '')?.[1]?.toLowerCase();
  if (!k) return [String(m.name || '')];
  return [t.idioma, t.idioma === 'es' ? 'es_419' : 'en_US', m.default_locale, 'en'].flatMap(l => {
    try {
      const o = JSON.parse(String(lee(`_locales/${l}/messages.json`)).replace(/^\uFEFF/, ''));
      return Object.entries(o).find(x => x[0].toLowerCase() === k)?.[1].message || [];
    } catch {
      return [];
    }
  });
}
async function baja(id) {
  const u = `${SERVICIO}?response=redirect&acceptformat=crx3&prodversion=${process.versions.chrome}&x=${encodeURIComponent(`id=${id}&uc`)}`,
    r = await sesion().fetch(u, { credentials: 'omit' });
  if (!r.ok || r.status === 204) throw Error('La tienda no la ha dado');
  const p = X.abre(Buffer.from(await r.arrayBuffer()));
  if (p.id !== id) throw Error('La tienda ha dado otra extensión');
  return p;
}
/// Deja una versión en su sitio. Primero en otra carpeta: a medias no se queda.
function deja(p, m) {
  const v = String(m.version);
  if (!/^\d+(\.\d+){0,3}$/.test(v)) throw Error('El número de versión no vale');
  const d = carpeta(p.id, v),
    t = carpeta(p.id, 'nueva-' + Date.now());
  fs.mkdirSync(t, { recursive: true });
  try {
    X.saca(p, t);
    fs.rmSync(d, { recursive: true, force: true });
    fs.renameSync(t, d);
  } catch (e) {
    fs.rmSync(t, { recursive: true, force: true });
    throw e;
  }
  manifiestos.delete(d);
  vistos.clear();
  return v;
}
/// Baja una de la tienda, enseña qué podrá hacer y, si se acepta, la pone. Devuelve si se ha puesto.
async function instala(id, { v, p }, preparado) {
  if (!posible || !ID.test(id) || instalando.has(id)) return false;
  if (busca(id)) return activa(id, true).then(() => true);
  instalando.add(id);
  try {
    const x = preparado || (await baja(id)),
      l = X.archivos(x.zip),
      m = X.manifiesto(l),
      todos = nombres(m, f => l.find(y => y[0] === f)[1].toString('utf8')),
      nombre = todos[0] ?? t('extensiones.una'),
      sobra = B.quitaAnuncios(id, m, todos),
      mal = sobra ? B.AVISO : Q.rechazo(m),
      i = l.find(y => y[0] === String(mejor(m.icons)).replace(/^\.?\//, ''));
    if (mal) throw Object.assign(Error(mal), { claro: true, sobra });
    const si = await v.pide(p, 'extension', {
      titulo: t('extensiones.anadirEsa', { nombre }),
      icono: i ? nativeImage.createFromBuffer(i[1]).toDataURL() : '',
      boton: t('extensiones.anadir'),
      ...Q.explica(m),
    });
    if (!si) return false;
    const e = {
      id,
      version: deja(x, m),
      nombre,
      activa: true,
      fijada: false,
      permisos: Q.pide(m),
      motivo: NUEVA,
      sincro: true,
    };
    lista().push(e);
    await carga(e);
    D.guardar();
    S.todas();
    v.avisa(t(e.fallo ? 'extensiones.anadidaSinArrancar' : 'extensiones.anadida', { nombre: e.nombre }));
    return true;
  } finally {
    instalando.delete(id);
  }
}
/// Una carpeta del equipo, para quien hace extensiones. Se usa donde está: al quitarla no se borra.
async function deCarpeta(dir, { v, p }) {
  dir = path.resolve(dir);
  const m = manifiesto(dir) || (manifiestos.delete(dir), null);
  manifiestos.delete(dir);
  if (!m) return t('extensiones.sinExtension');
  const todos = nombres(m, f => fs.readFileSync(path.join(dir, f), 'utf8')),
    mal = B.quitaAnuncios('', m, todos) ? B.AVISO : Q.rechazo(m);
  if (mal) return mal;
  if (lista().some(x => x.carpeta === dir)) return t('extensiones.yaEsta');
  const si = await v.pide(p, 'extension', {
    titulo: t('extensiones.anadirEsa', { nombre: /^__MSG_/.test(m.name) ? path.basename(dir) : m.name }),
    icono: imagen(dir, { path: m.icons }),
    boton: t('extensiones.anadir'),
    ...Q.explica(m),
  });
  if (!si) return '';
  const e = {
    id: '',
    version: String(m.version),
    nombre: m.name,
    activa: true,
    fijada: false,
    permisos: Q.pide(m),
    carpeta: dir,
    motivo: NUEVA,
    sincro: true,
  };
  lista().push(e); // Antes de abrirla: su proceso de fondo pregunta enseguida.
  await carga(e);
  if (e.fallo || lista().some(x => x !== e && x.id === e.id)) {
    D.datos().extensiones = lista().filter(x => x !== e);
    return e.fallo ? t('extensiones.leFaltaAlgo') : t('extensiones.yaEsta');
  }
  D.guardar();
  S.todas();
  return '';
}
async function activa(id, si) {
  const x = busca(id);
  if (!x || x.activa === si) return;
  x.activa = si;
  if (si) await carga(x);
  else descarga(id);
  D.guardar();
  S.todas();
}
/// Se quita con sus archivos y con lo que haya guardado.
async function quita(id) {
  const x = busca(id);
  if (!x) return;
  descarga(id);
  D.datos().extensiones = lista().filter(y => y !== x);
  await sesion()
    .clearStorageData({ origin: `chrome-extension://${id}` })
    .catch(() => {});
  if (ID.test(id)) (D.datos().extensionesPorBorrar ||= []).push(id);
  limpiaRestos();
  D.guardar();
  S.todas();
}
/// Lo que quede de las quitadas. En Windows un archivo puede seguir en uso: se vuelve a probar al arrancar.
function limpiaRestos() {
  const d = D.datos();
  d.extensionesPorBorrar = (d.extensionesPorBorrar || []).filter(id => {
    if (!ID.test(id) || busca(id)) return false;
    try {
      for (const c of [
        carpeta(id),
        ...['Local Extension Settings', 'Sync Extension Settings', 'Managed Extension Settings'].map(n =>
          path.join(app.getPath('userData'), n, id),
        ),
      ])
        fs.rmSync(c, { recursive: true, force: true });
      return false;
    } catch {
      return true;
    }
  });
}
const fija = (id, si) => {
  const x = busca(id);
  if (!x) return;
  x.fijada = !!si;
  D.guardar();
  S.todas();
};
/// `antes`: delante de cuál. Sin ella, al final.
function ordena(id, antes) {
  const l = lista(),
    x = busca(id);
  if (!x || id === antes) return;
  l.splice(l.indexOf(x), 1);
  const i = l.findIndex(y => y.id === antes);
  l.splice(i < 0 ? l.length : i, 0, x);
  D.guardar();
  S.todas();
}

// --- actualizar ---
const mayor = (a, b) => {
  const x = a.split('.').map(Number),
    y = b.split('.').map(Number);
  for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
/// Las que tienen versión nueva, según la tienda: [id, versión].
function nuevas(xml, l) {
  return [...xml.matchAll(/<app\b([^>]*)>([^]*?)<\/app>/g)]
    .map(([, a, d]) => [
      /appid="([a-p]{32})"/.exec(a)?.[1],
      /<updatecheck\b[^>]*\bversion="([\d.]+)"/.exec(d)?.[1],
      /<updatecheck\b[^>]*\bstatus="ok"/.test(d),
    ])
    .filter(([id, v, ok]) => ok && v && l.some(x => x.id === id && mayor(v, x.version)))
    .map(([id, v]) => [id, v]);
}
/// Una vez al día, y solo si hay alguna de la tienda. Devuelve cuántas se han puesto al día y cuántas esperan permiso.
async function alDia(ya) {
  const l = posible ? lista().filter(x => !x.carpeta) : [],
    d = D.datos(),
    r = { puestas: 0, esperan: 0 };
  if (!l.length || (ya !== true && Date.now() - (d.extensionesMiradas || 0) < DIA)) return r;
  d.extensionesMiradas = Date.now();
  D.guardar();
  try {
    const q = l.map(x => 'x=' + encodeURIComponent(`id=${x.id}&v=${x.version}&uc`)).join('&'),
      t = await sesion().fetch(
        `${SERVICIO}?response=updatecheck&acceptformat=crx3&prodversion=${process.versions.chrome}&${q}`,
        { credentials: 'omit' },
      );
    if (!t.ok) throw Error('la tienda ha contestado ' + t.status);
    for (const [id] of nuevas(await t.text(), l))
      try {
        (await sube(busca(id))) ? r.puestas++ : r.esperan++;
      } catch (e) {
        console.error('Extensión', id, e.message);
      }
  } catch (e) {
    if (ya === true) throw e;
    console.error('Actualizar extensiones:', e.message);
  }
  S.todas();
  return r;
}
/// Pone la versión nueva. Si pide más permisos, solo con `vale`; si no, se apunta y sigue la de antes.
async function sube(x, vale, preparado) {
  const p = preparado || (await baja(x.id)),
    m = X.manifiesto(X.archivos(p.zip)),
    // Lo aceptado es lo que se enseñó: si mientras tanto la tienda ha sacado otra que pide más, se pregunta de nuevo.
    mas = Q.deMas([...x.permisos, ...((vale && x.espera?.permisos) || [])], Q.pide(m));
  if (Q.rechazo(m) || !busca(x.id)) return false;
  if (mas.length) {
    x.espera = { version: String(m.version), permisos: Q.pide(m), puede: Q.explica(m).puede };
    D.guardar();
    return false;
  }
  const vieja = donde(x);
  x.motivo = { reason: 'update', previousVersion: x.version };
  x.version = deja(p, m);
  x.permisos = Q.pide(m);
  delete x.espera;
  descarga(x.id);
  if (x.activa) await carga(x);
  if (vieja !== donde(x)) fs.rmSync(vieja, { recursive: true, force: true });
  D.guardar();
  S.todas();
  return true;
}

/// Para la página de Extensiones.
const ficha = x => {
  const m = manifiesto(donde(x)) || {},
    e = cargada(x.id),
    o = m.options_page || m.options_ui?.page,
    d = e?.manifest.description || '';
  return {
    id: x.id,
    nombre: x.nombre,
    version: x.version,
    descripcion: /^__MSG_/.test(d) ? '' : d,
    icono: icono(x.id),
    activa: x.activa,
    fijada: x.fijada,
    fallo: x.fallo || '',
    carpeta: x.carpeta || '',
    espera: x.espera ? { version: x.espera.version, puede: x.espera.puede } : null,
    // Las que ya estaban puestas no se apagan ni se quitan solas.
    sobra: B.quitaAnuncios(x.id, m, [x.nombre, String(m.name)]) ? B.AVISO : '',
    opciones: !!(o && e),
    ...Q.explica(m),
  };
};
const opciones = id => {
  const x = busca(id),
    m = x && cargada(id) && manifiesto(donde(x)),
    o = m && (m.options_page || m.options_ui?.page);
  return o ? new URL(o, `chrome-extension://${id}/`).href : '';
};

// --- la tienda ---
const deTienda = e => {
  try {
    const f = e.senderFrame;
    return f && f === e.sender.mainFrame && new URL(f.url).origin === TIENDA && e.sender.session === sesion()
      ? S.deWC.get(e.sender)
      : null;
  } catch {
    return null;
  }
};
const enTienda = x => ({
  id: x.id,
  name: x.nombre,
  version: x.version,
  enabled: x.activa,
  type: 'extension',
  mayDisable: true,
});
const TIENDA_PIDE = {
  'chromeWebstore.beginInstall': async (y, d) => {
    try {
      if (!(await instala(String(d?.id), y))) return { result: 'user_cancelled' };
      return { result: 'success' };
    } catch (e) {
      console.error('Instalar:', e.message);
      y.v.avisa(
        e.claro ? e.message : t('extensiones.noInstalada'),
        e.sobra && { texto: t('extensiones.verEscudo'), hacer: () => y.v.abreInterna('ruster://ajustes/#escudo') },
      );
      return { result: 'install_error', message: e.message };
    }
  },
  'chromeWebstore.completeInstall': () => 'success',
  'chromeWebstore.getExtensionStatus': (_, id, t) => {
    const x = busca(id);
    if (x) return x.activa ? 'enabled' : 'disabled';
    try {
      if (JSON.parse(t).manifest_version < 3) return 'deprecated_manifest_version';
    } catch {}
    return 'installable';
  },
  'chromeWebstore.getFullChromeVersion': () => ({ version_number: process.versions.chrome, app_name: 'Ruster' }),
  'chromeWebstore.getMV2DeprecationStatus': () => 'inactive',
  'chromeWebstore.getWebGLStatus': () => 'webgl_allowed',
  'chromeWebstore.getBrowserLogin': () => '',
  'chromeWebstore.getStoreLogin': () => '',
  'chromeWebstore.setStoreLogin': () => true,
  'chromeWebstore.getReferrerChain': () => 'EgIIAA==',
  'chromeWebstore.getIsLauncherEnabled': () => true,
  'chromeWebstore.enableAppLauncher': () => true,
  'chromeWebstore.isInIncognitoMode': () => false,
  'chromeWebstore.isPendingCustodianApproval': () => false,
  'chromeWebstore.install': () => ({ result: 'user_gesture_required' }),
  'chrome.management.getAll': () => lista().map(enTienda),
  'chrome.management.setEnabled': (_, id, si) => activa(id, !!si),
  'chrome.management.uninstall': async (y, id) => {
    if (busca(id) && (await y.v.preguntaQuitar(id))) await quita(id);
  },
};
if (posible)
  for (const [k, f] of Object.entries(TIENDA_PIDE))
    ipcMain.handle(k, (e, ...a) => {
      const y = deTienda(e);
      return y?.p ? f(y, ...a) : undefined;
    });

module.exports = {
  TIENDA,
  posible,
  inicia,
  pestana,
  elegida,
  mudada,
  menu,
  botones,
  ventanita,
  atajo,
  panelAlPulsar,
  toca: A.toca,
  avisaPulsada,
  icono,
  lista,
  busca,
  cargada,
  ficha,
  opciones,
  instala,
  deCarpeta,
  activa,
  quita,
  fija,
  ordena,
  alDia,
  sube,
  nuevas,
  cuando: () => listas,
};
