'use strict';
// Escribir, subrayar y dibujar en un PDF. Lo hace el visor del motor, en su propio proceso: el PDF es contenido ajeno y no recibe nada de
// Ruster. Aquí solo se abre esa parte y se guarda la copia que da el visor, que por su cuenta no puede tocar archivos (inject/preload.js).
const { app, dialog, ipcMain, shell } = require('electron'),
  fs = require('fs'),
  path = require('path'),
  { fileURLToPath } = require('url');
const { deWC, Ventana } = require('./window');
const VISOR = 'chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/',
  AVISO = 'La firma es un dibujo, no una firma digital';
const visor = p => {
  const wc = p?.vista?.webContents;
  return (wc && !wc.isDestroyed() && wc.mainFrame.framesInSubtree.find(f => f.url.startsWith(VISOR))) || null;
};
/// ¿Se puede escribir en lo que hay abierto? El visor del motor de Windows 7 no sabe.
const puede = p => parseInt(process.versions.chrome) >= 140 && !!visor(p);
/// Abre el lápiz del visor, que es donde están también el subrayador y la goma. El texto va en el botón de al lado.
async function escribe(v, p) {
  const hay = await visor(p)
    ?.executeJavaScript(
      `(() => {
        const b = document.querySelector('pdf-viewer')?.shadowRoot.querySelector('viewer-toolbar')?.shadowRoot.querySelector('#annotate');
        if (b && !b.disabled && b.getAttribute('aria-pressed') !== 'true') b.click();
        return !!b && !b.disabled;
      })()`,
    )
    .catch(() => false);
  v.avisa(hay ? AVISO : 'En este PDF no se puede escribir');
}

/// El archivo del que sale lo abierto, si es del equipo.
function original(p) {
  try {
    return fileURLToPath(p.vista.webContents.getURL().split('#')[0].split('?')[0]);
  } catch {
    return '';
  }
}
/// ¿Son el mismo archivo? También por un enlace o con otras mayúsculas.
function mismo(a, b) {
  try {
    const [x, y] = [a, b].map(f => fs.statSync(f, { bigint: true }));
    return x.ino === y.ino && x.dev === y.dev;
  } catch {
    return false;
  }
}
/// Un nombre que no exista ya: nunca se propone machacar nada.
function propone(carpeta, nombre, notas) {
  const n =
      String(nombre)
        .replace(/\.pdf$/i, '')
        .replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ')
        .replace(/^[. ]+/, '')
        .trim()
        .slice(0, 120) || 'documento',
    base = path.join(carpeta, n + (notas ? ' (con notas)' : ''));
  let r = base + '.pdf';
  for (let i = 1; fs.existsSync(r); i++) r = `${base} (${i}).pdf`;
  return r;
}
/// La copia que está guardando cada pestaña. Se escribe aparte y se cambia de nombre al final, para no dejar una a medias.
const copias = new Map();
function deja(wc) {
  const c = copias.get(wc);
  copias.delete(wc);
  if (c?.f)
    c.f
      .close()
      .then(() => fs.promises.rm(c.parte, { force: true }))
      .catch(() => {});
}
const deVisor = e => (e.senderFrame?.url.startsWith(VISOR) && deWC.get(e.sender)?.p && deWC.get(e.sender)) || null;
const ORDENES = {
  /// Dónde se guarda. Devuelve si se ha elegido.
  async elige({ v, p }, wc, { nombre, notas }) {
    if (copias.has(wc)) return false;
    const c = { notas: !!notas },
      de = original(p);
    copias.set(wc, c);
    const r = await dialog
      .showSaveDialog(v.w, {
        title: notas ? 'Guardar una copia con tus notas' : 'Guardar una copia',
        defaultPath: propone(Ventana.carpetaDescargas(v.privada), nombre, notas),
        filters: [{ name: 'PDF', extensions: ['pdf'] }],
        properties: ['showOverwriteConfirmation', ...(v.privada ? ['dontAddToRecent'] : [])],
      })
      .catch(() => ({}));
    if (copias.get(wc) !== c) return false;
    copias.delete(wc);
    if (!r.filePath || r.canceled) return false;
    const a = /\.pdf$/i.test(r.filePath) ? r.filePath : r.filePath + '.pdf';
    // Con la terminación añadida, el sistema no ha preguntado si se cambia el que hubiera.
    if ((de && mismo(de, a)) || (a !== r.filePath && fs.existsSync(a))) {
      v.avisa('El original no se cambia: ponle otro nombre a la copia');
      return false;
    }
    c.a = a;
    c.parte = `${a}.${process.pid}.parte`;
    try {
      c.f = await fs.promises.open(c.parte, 'wx', 0o600);
    } catch {
      v.avisa('Ahí no se puede guardar');
      return false;
    }
    c.n = 0;
    copias.set(wc, c);
    if (wc.isDestroyed()) deja(wc);
    else wc.once('destroyed', () => deja(wc));
    return true;
  },
  async trozo(_, wc, b) {
    const c = copias.get(wc);
    if (!c?.f || !(b instanceof Uint8Array)) throw Error('no hay copia abierta');
    if (!c.n && Buffer.from(b.buffer, b.byteOffset, Math.min(5, b.length)).toString('latin1') !== '%PDF-') {
      deja(wc);
      throw Error('no es un PDF');
    }
    c.n += b.length;
    await c.f.writeFile(b);
  },
  async fin({ v }, wc) {
    const c = copias.get(wc);
    if (!c?.n) throw Error('no hay copia abierta');
    copias.delete(wc);
    try {
      await c.f.sync().catch(() => {});
      await c.f.close();
      await fs.promises.chmod(c.parte, 0o666 & ~UMASK);
      await fs.promises.rename(c.parte, c.a);
    } catch (e) {
      fs.promises.rm(c.parte, { force: true }).catch(() => {});
      v.avisa('No se ha podido guardar el PDF');
      throw e;
    }
    v.avisa(c.notas ? 'Copia guardada. ' + AVISO : 'PDF guardado', {
      texto: 'Abrir carpeta',
      hacer: () => shell.showItemInFolder(c.a),
    });
  },
  async suelta({ v }, wc, { mal }) {
    if (mal && copias.has(wc)) v.avisa('No se ha podido guardar el PDF');
    deja(wc);
  },
  /// pdf-lib, dentro del visor: el PDF nunca se lee en el proceso principal.
  async biblioteca(_, __, ___, marco) {
    await marco.executeJavaScript(fs.readFileSync(path.join(__dirname, '../pdf/pdf-lib.min.js'), 'utf8') + ';0');
  },
  /// El visor imprime sin los textos: los pone la copia.
  async imprime({ v }) {
    v.avisa('Para imprimirlo con el texto, guarda la copia e imprime esa');
  },
};
const UMASK = process.umask();
ipcMain.handle('pdf', (e, orden, x) => {
  const y = deVisor(e);
  if (!y || !Object.hasOwn(ORDENES, orden)) throw Error('no permitido');
  return ORDENES[orden](y, e.sender, x ?? {}, e.senderFrame);
});
app.on('will-quit', () => {
  for (const c of copias.values())
    if (c.parte)
      try {
        fs.rmSync(c.parte, { force: true });
      } catch {}
});
module.exports = { puede, escribe, propone, mismo, AVISO };
