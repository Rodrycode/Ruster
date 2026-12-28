'use strict';
// Rellenar los formularios de las webs: la contraseña guardada, una nueva o los datos de contacto. La lista la dibuja Ruster encima de
// la página, que no sabe qué hay guardado hasta que se elige. Lo que reconoce los campos está en inject/.
const { ipcMain } = require('electron');
const A = require('../storage/addresses'),
  D = require('../storage/data'),
  G = require('../storage/password-generator'),
  H = require('../shield/phishing'),
  { deWC, origenDe } = require('./shared'),
  { t } = require('../i18n');
/// Quien pide y desde dónde. Solo la página principal de una pestaña: en un marco no se rellena nada.
function deQuien(e) {
  const y = deWC.get(e.sender),
    f = e.senderFrame,
    o = origenDe(f);
  return y?.p && f === e.sender.mainFrame && o && !H.marcada(f.url) ? { ...y, f, o, wc: e.sender } : null;
}
const manda = (q, x) => {
  try {
    if (!q.wc.isDestroyed() && origenDe(q.f) === q.o) q.f.send('rellena', x);
  } catch {}
};
/// De los píxeles de la página a los de la ventana, sin salirse de la zona de la página.
function ancla(v, wc, c) {
  const z = v.sitioDe(v.actual),
    k = wc.getZoomFactor(),
    n = x => (Number.isFinite(+x) ? +x * k : 0),
    entre = (x, a, b) => Math.round(Math.min(b, Math.max(a, x)));
  return {
    x: entre(z.x + n(c?.x), z.x, z.x + z.width),
    y: entre(z.y + n(c?.y), z.y, z.y + z.height),
    al: entre(n(c?.al), 0, 200),
  };
}
/// Debajo del campo. No tapa una pregunta ni otra cosa que esté abierta.
function ensena(q, caja, datos, hacer) {
  const { v, p, wc } = q;
  if (v.actual !== p || v.completa || (v.enPanel && !['rellenar', 'aviso'].includes(v.enPanel.tipo))) return false;
  v.abre('rellenar', { ...datos, ancla: ancla(v, wc, caja) });
  Object.assign(v.abierto, { hacer, desde: Date.now(), i: -1 });
  return true;
}
/// Las contraseñas: con una cuenta se rellena al entrar en el campo; con varias, se elige. `directo`: se ha pulsado en el propio campo o se
/// ha llegado con el tabulador. Si no, o en una ventana privada, se elige siempre: entrar ahí con la cuenta de uno tiene que ser queriendo.
ipcMain.handle('clave-pide', (e, u, caja, vez, directo) => {
  const q = deQuien(e);
  if (!q || !D.claves.posible()) return null;
  u = String(u);
  const l = D.claves.de(q.o).filter(x => !u || x.u === u);
  if (!l.length) return null;
  if (l.length < 2 && directo === true && !q.v.privada) return D.claves.pide(q.o, u);
  const cuentas = l.map(x => x.u).reverse(); // La última guardada, primero.
  return ensena(q, caja, { que: 'cuentas', lista: cuentas.map(u => ({ t: u || t('claves.sinUsuario') })) }, i => {
    const x = D.claves.una(q.o, cuentas[i]),
      p = x && D.claves.abre(x);
    if (p) manda(q, { vez, u: x.u, p });
  })
    ? 'lista'
    : null;
});
/// Una contraseña nueva. En una ventana privada no: no se guardaría, y se perdería.
ipcMain.on('clave-nueva', (e, caja, vez, tope) => {
  const q = deQuien(e);
  if (!q || q.v.privada || !D.claves.posible() || D.datos().sinClaves.includes(q.o)) return;
  const o = G.opciones(D.datos().generador, +tope),
    x = { propuesta: G.genera(o, +tope) };
  if (
    ensena(q, caja, { que: 'nueva', ...o, max: Math.min(40, +tope || 40), propuesta: x.propuesta }, () =>
      manda(q, { vez, p: x.propuesta }),
    )
  )
    q.v.abierto.genera = y => {
      D.datos().generador = G.opciones(y);
      D.guardar();
      x.propuesta = G.genera(y, +tope);
      q.v.alPanel({ propuesta: x.propuesta });
    };
});
/// Los datos de contacto. En una ventana privada, solo si se pide con el botón derecho; con Tor, nunca: dirían quién eres.
ipcMain.on('direccion-pide', (e, campos, caja, vez, pedida) => {
  const q = deQuien(e);
  if (!q || q.v.tor || (q.v.privada && !pedida)) return;
  campos = (Array.isArray(campos) ? campos : []).slice(0, 40).map(String);
  const l = A.lista()
    .map(f => ({ f, d: A.para(f, campos) }))
    .filter(x => Object.keys(x.d).length);
  if (!l.length) return pedida === true && q.v.avisa(t('rellenar.sinCampos'));
  ensena(
    q,
    caja,
    {
      que: 'direcciones',
      lista: l.map(({ f, d }) => ({ t: f.etiqueta, d: A.resumen(f), r: A.queRellena(Object.keys(d)) })),
    },
    i => {
      manda(q, { vez, d: l[i].d });
      q.v.avisa(t('rellenar.rellenados'), { texto: t('comun.deshacer'), hacer: () => manda(q, { vez, deshaz: true }) });
    },
  );
});
ipcMain.on('rellenar-mueve', (e, caja) => {
  const y = deWC.get(e.sender),
    a = y?.v.abierto;
  if (!y?.p || y.v.actual !== y.p || a?.tipo !== 'rellenar') return;
  const n = ancla(y.v, e.sender, caja),
    { x, y: alto, al } = a.datos.ancla;
  if (n.x === x && n.y === alto && n.al === al) return;
  a.datos.ancla = n;
  a.desde = Date.now(); // Acaba de ponerse ahí: como si saliera ahora.
  y.v.colocaPanel();
});
ipcMain.on('rellenar-fuera', e => {
  const y = deWC.get(e.sender);
  if (y?.p && y.v.actual === y.p) y.v.cierraPanel(['rellenar']);
});
/// Un formulario enviado con datos de contacto que no están guardados.
ipcMain.on('direccion-usada', async (e, x) => {
  const q = deQuien(e);
  if (!q || q.v.privada || !A.posible() || D.reservada(q.f.url) || D.datos().sinDirecciones.includes(q.o)) return;
  const f = A.deFormulario(x),
    n = f && A.novedad(f);
  if (!n) return;
  q.p.pedidos.filter(z => z.tipo === 'guardar-direccion').forEach(z => z.fin(null));
  const r = await q.v.pide(
    q.p,
    'guardar-direccion',
    {
      origen: D.huesped(q.o),
      cambia: n.id ? n.etiqueta : '',
      lineas: A.CAMPOS.filter(([k]) => k !== 'pais' && n[k]).map(([k]) => n[k]),
    },
    true,
  );
  if (r === 'guardar') q.v.avisa(A.pon(n) || t('datos.guardados'));
  if (r === 'nunca') {
    D.datos().sinDirecciones.push(q.o);
    D.guardar();
  }
});
/// Un clic que ya iba de camino cuando ha salido la lista no elige nada: la página podría haberlo buscado.
const PRONTO = 350;
function elige(v, i) {
  const a = v.abierto;
  if (a?.tipo !== 'rellenar' || Date.now() - a.desde < PRONTO) return;
  const n = a.datos.lista?.length ?? 1;
  if (!(i >= 0 && i < n)) return;
  v.cierraPanel();
  v.wc?.focus();
  a.hacer(i);
}
let suelta = '';
/// Las teclas que mueven la lista no llegan a la página, tampoco al soltarlas: así no se entera de que la hay. `true` si es una de ellas.
function tecla(v, i) {
  if (i.type === 'keyUp' && i.key === suelta) {
    suelta = '';
    return true;
  }
  const a = v.abierto;
  if (i.type !== 'keyDown' || a?.tipo !== 'rellenar' || i.alt || i.control || i.meta) return false;
  const n = a.datos.lista?.length ?? 1;
  if (i.key === 'ArrowDown') a.i = (a.i + 1) % n;
  else if (i.key === 'ArrowUp') a.i = a.i > 0 ? a.i - 1 : n - 1;
  else if (i.key === 'Escape') v.cierraPanel();
  else if (i.key === 'Enter' && a.i >= 0) elige(v, a.i);
  else return false;
  if (v.abierto === a) v.alPanel({ marca: a.i });
  suelta = i.key;
  return true;
}
/// Con el botón derecho en un campo.
function menu(v, p, c) {
  if (!p || !origenDe(c.frame) || c.frame !== p.vista.webContents.mainFrame || H.marcada(p.url)) return [];
  const q = { wc: p.vista.webContents, f: c.frame, o: origenDe(c.frame) },
    m = [];
  if (c.formControlType === 'input-password') {
    if (!v.privada && D.claves.posible())
      m.push({ label: t('rellenar.proponer'), click: () => manda(q, { pide: 'nueva' }) });
  } else if (!v.tor && A.lista().length)
    m.push({ label: t('rellenar.conMisDatos'), click: () => manda(q, { pide: 'direccion' }) });
  return m;
}
module.exports = { ancla, elige, tecla, menu };
