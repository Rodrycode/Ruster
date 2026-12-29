'use strict';
// Lo que piden las páginas de Ruster: ajustes, historial, favoritos, contraseñas… Solo contesta a ellas, nunca a una web.
const { app, dialog, ipcMain } = require('electron'),
  fs = require('fs'),
  path = require('path');
const A = require('../windows/appearance'),
  B = require('../downloads/media-download'),
  C = require('../storage/columns'),
  D = require('../storage/data'),
  E = require('../shield/shield'),
  F = require('../storage/addresses'),
  G = require('../downloads/downloads'),
  H = require('../shield/phishing'),
  I = require('../i18n'),
  TR = require('../language/translate'),
  IP = require('../language/pieces'),
  US = require('../language/subtitles'),
  K = require('../storage/clipboard'),
  L = require('../windows/tasks'),
  LL = require('../storage/passkeys'),
  N = require('../updates/updates'),
  O = require('../network/countries'),
  P = require('../network/proxy'),
  Q = require('../storage/clear-data'),
  W = require('../network/third-party'),
  Y = require('../network/https'),
  T = require('../network/tor'),
  M = require('../network/own-vpn'),
  R = require('../network/vpn'),
  S = require('../storage/password-generator'),
  U = require('../storage/owner'),
  { otra: otraSalida } = require('../network/vpn-refused'),
  V = require('../windows/window'),
  previa = require('../storage/previous-session'),
  tema = require('../windows/theme'),
  { categoria } = require('../storage/categories'),
  { reinicia } = require('../windows/restart'),
  { dominio } = require('../storage/domain'),
  { abreSesion } = require('../windows/saved-session'),
  { TIEMPOS } = require('../windows/sleep'),
  { t } = I,
  { GESTORES, SUYA, abreCarpeta } = require('../downloads/folders'),
  { PERMISOS } = require('../windows/permissions'),
  { escribeCSV, escribeFavoritos, leeCSV, leeFavoritos } = require('../storage/import-files'),
  { quita: quitaAparato } = require('../windows/devices'),
  { esDefecto, ponDefecto } = require('../windows/default-browser');
const { Ventana, ventanas, deWC, todas } = V,
  { deFiar } = require('../windows/shared');
const LINUX = process.platform === 'linux';
// La de lectura no: lo que enseña es de una web. Tiene su propio canal, en reading/reader.js.
const interno = e => {
  const f = e.senderFrame;
  return f && f === e.sender.mainFrame && deFiar(f.url) ? deWC.get(e.sender) : null;
};
const elige = async (v, title, ext) => {
  const r = await dialog.showOpenDialog(v.w, {
    title,
    filters: [{ name: title, extensions: ext }],
    properties: ['openFile'],
  });
  return r.filePaths[0];
};
const ORDENES = {
  ...require('./home-handlers'),
  ...require('./extension-handlers'),
  ...require('../updates/handlers').ordenes,
  ...require('../profiles/handlers').ordenes,
  ...require('../sync/handlers').ordenes,
  buscar: (x, { v }) => v.ir(String(x)),
  recuperar: (_, { v }) => {
    if (!v.privada && previa.cuantas()) abreSesion(previa.coge(), v);
  },
  /// De una vez, lo que cabe en pantalla, y cuántas hay desde cada fecha.
  historial: x => {
    const q = String(x?.q || '').toLowerCase(),
      l = D.datos().historial.filter(h => !q || (h.titulo + h.url).toLowerCase().includes(q)),
      v = l.filter(h => h.t >= (+x?.desde || 0));
    return {
      lista: v.slice(-Math.min(1e4, Math.max(1, +x?.n || 300))).reverse(),
      total: v.length,
      cuentas: (x?.fechas || []).slice(0, 9).map(f => l.filter(h => h.t >= f).length),
    };
  },
  'historial-quita': x => {
    const d = D.datos();
    d.historial = d.historial.filter(h => !(x.url ? h.url === x.url && h.t === x.t : h.t >= x.desde && h.t < x.hasta));
    C.olvidaVisitas();
  },
  favoritos: () => ({
    lista: C.marcadores().map(f => ({ ...f, icono: V.iconoDe(f.url) })),
    carpetas: C.carpetas(),
  }),
  'favoritos-pon': l => C.ponMarcadores(l),
  'carpeta-crea': n => C.creaCarpeta(n),
  'carpeta-nombra': x => C.nombraCarpeta(x.id, x.nombre),
  'carpeta-quita': (id, { v }) => v.quitaCarpeta(id),
  tareas: (x, { v }) => L.lista(v),
  'tarea-cierra': id => L.cierra(id),
  descargas: (x, { v }) => G.lista(v),
  bajada: (x, { v }) => G.haceCon(v, x.o, x.id),
  'carpeta-descargas': (x, { v }) => abreCarpeta(Ventana.carpetaDescargas(v.privada)),
  'pega-lista': (x, { v }) => v.abre('lista', { posible: B.posible() }),
  claves: () => ({
    filtradas: D.datos().filtradas,
    posible: D.claves.posible(),
    lista: D.claves.todas().map(({ o, u }) => ({ o, u })),
    nunca: D.datos().sinClaves,
    passkeys: LL.lista(),
  }),
  'passkey-quita': async (id, { v }) => {
    const x = LL.lista().find(y => y.id === id);
    if (!x) return false;
    const { response } = await dialog.showMessageBox(v.w, {
      message: t('passkeys.borrarEsa', { web: x.rp }),
      detail: (x.usuario ? x.usuario + '\n\n' : '') + t('passkeys.borrarNota'),
      buttons: [t('comun.borrar'), t('comun.cancelar')],
      defaultId: 1,
      cancelId: 1,
    });
    if (response) return false;
    LL.quita(id);
    return true;
  },
  'passkey-pin': async x => {
    if (!LL.vale(x?.nuevo)) return t('passkeys.pinCorto', { n: LL.MINIMO });
    if (LL.espera()) return t('passkeys.esperaSegundos', { n: LL.espera() });
    try {
      return (await LL.cambiaPin(x.viejo, x.nuevo)) ? '' : t('passkeys.noEsElDeAhora');
    } catch {
      return t('passkeys.sinLlavero');
    }
  },
  /// Todo lo que enseña una contraseña pasa antes por storage/owner.js.
  'claves-comprueba': () => U.posible(),
  'clave-ver': async x => {
    const k = D.claves.una(String(x?.o), String(x?.u));
    return k && (await U.eres(t('claves.paraVer'))) ? D.claves.abre(k) : null;
  },
  'clave-genera': () => S.genera(D.datos().generador),
  /// Añade una o, con `de`, cambia la que había. Da qué está mal, `null` si se ha dejado, o nada.
  'clave-pon': async (x, { v }) => {
    if (!D.claves.posible()) return t('datos.noHayLlavero');
    const o = D.esDireccion(String(x?.o)) ? D.origen(D.direccion(String(x.o))) : '',
      u = String(x?.u || '').trim(),
      p = String(x?.p || ''),
      de = x?.de && D.claves.una(String(x.de.o), String(x.de.u));
    if (!o) return t('claves.faltaWeb');
    if (!p) return t('claves.faltaClave');
    if (x.de && !de) return t('claves.yaNoEsta');
    if (de && !(await U.eres(t('claves.paraCambiar')))) return t('claves.sinCambiar');
    const hay = D.claves.una(o, u);
    if (hay && hay !== de) {
      const { response } = await dialog.showMessageBox(v.w, {
        message: t('claves.yaHay'),
        detail: `${D.huesped(o)}\n${u || t('claves.sinUsuario')}\n\n${t('claves.siSigues')}`,
        buttons: [t('claves.cambiarla'), t('comun.cancelar')],
        cancelId: 1,
      });
      if (response) return null;
    }
    D.claves.cambia(de || { o, u }, { o, u, p });
    return '';
  },
  'claves-saca': async (_, { v }) => {
    if (!(await U.eres(t('claves.paraExportar')))) return;
    const { response } = await dialog.showMessageBox(v.w, {
      type: 'warning',
      message: t('claves.exportarTodas'),
      detail: t('claves.sinCifrar'),
      buttons: [t('claves.exportarYa'), t('comun.cancelar')],
      defaultId: 1,
      cancelId: 1,
    });
    if (response) return;
    const r = await dialog.showSaveDialog(v.w, {
      defaultPath: path.join(app.getPath('documents'), t('claves.archivo') + '.csv'),
    });
    if (!r.filePath) return;
    const l = D.claves.todas().map(k => ({ o: k.o, u: k.u, p: D.claves.abre(k) })),
      bien = l.filter(k => k.p);
    try {
      fs.rmSync(r.filePath, { force: true }); // Si ya existía, conservaría sus permisos.
      fs.writeFileSync(r.filePath, escribeCSV(bien), { mode: 0o600 });
    } catch {
      return t('claves.noGuardado');
    }
    return (
      t('claves.exportadas', { n: bien.length }) +
      (bien.length < l.length ? ' ' + t('claves.noLeidas', { n: l.length - bien.length }) : '')
    );
  },
  'clave-copia': async (x, { v }) => {
    if (!(await U.eres(t('claves.paraCopiar')))) return false;
    // Donde no se puede preguntar quién es, al menos que no baste con un clic.
    if (!(await U.posible())) {
      const { response } = await dialog.showMessageBox(v.w, {
        message: t('claves.copiarEsa'),
        detail: `${x.o}\n${x.u}\n\n${t('claves.copiarNota')}`,
        buttons: [t('comun.copiar'), t('comun.cancelar')],
        cancelId: 1,
      });
      if (response) return false;
    }
    const k = D.claves.una(x.o, x.u),
      p = k && D.claves.abre(k);
    if (!p) return false;
    await K.escribe(p);
    setTimeout(() => K.borra(p), 40000);
    return true;
  },
  'claves-filtradas': () => require('../storage/leaks').mira(),
  'clave-cambia': (x, { v }) => {
    const o = D.origen(String(x?.o));
    if (o && D.claves.de(o).length) v.nueva(o + '/.well-known/change-password');
  },
  'clave-quita': x => D.claves.quita(x.o, x.u),
  /// Los datos de contacto que se rellenan en los formularios.
  direcciones: () => ({
    posible: F.posible(),
    campos: F.CAMPOS,
    lista: F.lista().map(f => ({ ...f, resumen: F.resumen(f) })),
    nunca: D.datos().sinDirecciones,
  }),
  'direccion-pon': x => F.pon(x || {}),
  'direccion-quita': id => F.quita(String(id)),
  'direccion-pregunta': o => {
    const d = D.datos();
    d.sinDirecciones = d.sinDirecciones.filter(x => x !== o);
    D.guardar();
  },
  'nunca-quita': x => {
    const d = D.datos();
    d.sinClaves = d.sinClaves.filter(o => o !== x);
    D.guardar();
  },
  'claves-trae': async (_, { v }) => {
    if (!D.claves.posible()) return t('datos.noHayLlavero');
    const f = await elige(v, t('claves.archivoClaves'), ['csv']);
    if (!f) return;
    const l = leeCSV(fs.readFileSync(f, 'utf8').replace(/^\ufeff/, ''));
    for (const x of l) D.claves.guarda(x.o, x.u, x.p);
    return t('claves.anadidas', { n: l.length });
  },
  ajustes: () => {
    const {
      barra,
      buscador,
      restaurar,
      formaAbrir,
      inicio,
      carpeta,
      carpetaTor,
      carpetaIncognito,
      preguntar,
      sinEscudo,
      conEscudo,
      permisos,
      aparatos,
      claudeManda,
      listasSolas,
      versionesSolas,
      sinCookies,
      rechazaGoogle,
      patrocinados,
      sinAnunciosMedios,
      gestor,
      proxy,
      tema,
      tipoInicio,
      ladoPestanas,
      alSalir,
      conservan,
      bloqueaTerceros,
      antifraude,
      avisaSinCifrar,
      dormir,
      despiertas,
    } = D.datos();
    return {
      dormir,
      despiertas,
      ...(I.mandos.listo && { idiomas: I.IDIOMAS, idioma: I.guardado() }),
      alSalir,
      conservan,
      bloqueaTerceros,
      antifraude,
      avisaSinCifrar,
      terceros: { posible: W.posible, activo: W.activo },
      tema,
      tipoInicio,
      ladoPestanas,
      sinAnunciosMedios,
      carpetaTor,
      carpetaIncognito,
      proxy,
      tiposProxy: P.TIPOS,
      gestor,
      gestores: GESTORES().map(({ id, nombre }) => ({ id, nombre })),
      claudeManda,
      listasSolas,
      versionesSolas,
      versiones: N.estado(),
      sinCookies,
      rechazaGoogle,
      patrocinados,
      listas: E.estadoListas(),
      barra,
      buscador,
      restaurar,
      formaAbrir,
      inicio,
      preguntar,
      sinEscudo,
      conEscudo,
      permisos,
      aparatos,
      carpeta: carpeta || app.getPath('downloads'),
      buscadores: D.nombresBuscadores(),
      propios: D.propios(),
      predeterminado: esDefecto(),
      linux: LINUX,
      ruster: fs.existsSync(rutaRuster()),
      version: app.getVersion(),
      chromium: process.versions.chrome,
      nombres: PERMISOS,
    };
  },
  idioma: x => I.mandos.listo && I.guarda(String(x)),
  reinicia: (_, { v }) => reinicia(v),
  ajuste: x => {
    const d = D.datos();
    if (
      x.k in
      {
        barra: 1,
        restaurar: 1,
        preguntar: 1,
        claudeManda: 1,
        listasSolas: 1,
        versionesSolas: 1,
        sinCookies: 1,
        rechazaGoogle: 1,
        patrocinados: 1,
        sinAnunciosMedios: 1,
        bloqueaTerceros: 1,
        antifraude: 1,
        avisaSinCifrar: 1,
        filtradas: 1,
      }
    )
      d[x.k] = !!x.v;
    if (x.k === 'claudeManda' && !x.v) require('../claude/browser-control').detenido();
    if (x.k === 'ofreceTraducir') d.traducir = { ...d.traducir, ofrece: !!x.v };
    if (x.k === 'sinCookies') E.actualizar().catch(e => console.error('Listas del escudo:', e.message));
    if (x.k === 'buscador' && D.nombresBuscadores().includes(x.v)) d.buscador = x.v;
    if (x.k === 'dormir' && TIEMPOS.includes(+x.v)) d.dormir = +x.v;
    if (x.k === 'gestor') d.gestor = GESTORES().some(g => g.id === x.v) ? x.v : '';
    if (x.k === 'inicio') d.inicio = x.v ? D.direccion(String(x.v)) : '';
    if (x.k === 'formaAbrir' && ['normal', 'incognito', 'tor'].includes(x.v)) d.formaAbrir = x.v;
    if (x.k === 'tema' && tema.valido(x.v)) {
      d.tema = x.v;
      tema.aplica();
    }
    if (x.k === 'tipoInicio' && ['avanzada', 'tradicional'].includes(x.v) && d.tipoInicio !== x.v) {
      d.tipoInicio = x.v;
      V.todas(); // La estrella habla de otra cosa.
      // Las que ya estén abiertas cambian también.
      for (const v of ventanas)
        for (const { url, vista } of v.pestanas)
          if (url === V.INICIO && vista && !vista.webContents.isDestroyed()) vista.webContents.reload();
    }
    if (x.k === 'ladoPestanas' && ['arriba', 'izquierda'].includes(x.v)) {
      d.ladoPestanas = x.v;
      for (const v of ventanas) v.ponBotones();
    }
    D.guardar();
    for (const v of ventanas) v.coloca();
    todas();
  },
  'buscador-pon': x => D.ponBuscador(x || {}),
  'buscador-quita': n => D.quitaBuscador(String(n)),
  'despierta-quita': w => {
    const d = D.datos();
    d.despiertas = d.despiertas.filter(x => x !== w);
    D.guardar();
  },
  'permiso-quita': k => {
    delete D.datos().permisos[k];
    D.guardar();
  },
  'aparato-quita': quitaAparato,
  'escudo-quita': o => {
    const d = D.datos();
    d.sinEscudo = d.sinEscudo.filter(x => x !== o);
    d.conEscudo = d.conEscudo.filter(x => x !== o);
    D.guardar();
  },
  idiomas: () => {
    const { ofrece, idiomas, webs } = D.datos().traducir,
      lista = (l, nombre) => Object.entries(l).map(([k, que]) => ({ k, que, nombre: nombre(k) }));
    return {
      posible: TR.posible,
      ofrece,
      idiomas: lista(idiomas, TR.nombre),
      webs: lista(webs, k => k),
      piezas: IP.guardadas().map(x => ({ ...x, nombre: TR.pieza(x.k) })),
    };
  },
  'idioma-elige': x => {
    if (['idiomas', 'webs'].includes(x?.t)) TR.elegida(x.t, String(x.k), x.que);
  },
  'idioma-borra': k => {
    TR.para();
    US.para(); // En Windows no se borra lo que el motor tenga abierto.
    IP.quita(String(k));
  },
  proxy: x => P.cambia(x || {}),
  paises: () => ({
    ...O.estado(),
    vpn: R.ficha(),
    propias: M.lista(),
    favoritos: (D.datos().vpnFavoritos || [])
      .filter(c => Object.hasOwn(O.PAISES, c))
      .map(pais => ({ pais, nombre: O.PAISES[pais] })),
  }),
  'paises-comprueba': mas => O.comprueba(mas === true),
  'pais-favorito': c => {
    const d = D.datos(),
      l = d.vpnFavoritos || [];
    if (!Object.hasOwn(O.PAISES, c)) return;
    d.vpnFavoritos = l.includes(c) ? l.filter(x => x !== c) : [...l, c];
    D.guardar();
  },
  /// Para todo Ruster, desde ahora y cada vez que se abra. Vacío: la conexión de siempre.
  'pais-defecto': async c => {
    if (c && !M.es(c) && ![...O.estado().lista.map(x => x.pais), ...(D.datos().vpnFavoritos || [])].includes(c)) return;
    await R.pon(c);
  },
  /// Un archivo de WireGuard, para enseñar cómo se llama antes de guardarlo. Devuelve su nombre y lo que lleva.
  'vpn-archivo': async (_, { v }) => {
    const f = await elige(v, t('vpn.archivoWireguard'), ['conf']);
    if (!f) return null;
    if (fs.statSync(f).size > 64e3) return { mal: t('vpn.noEsWireguard') };
    const texto = fs.readFileSync(f, 'utf8');
    try {
      M.lee(texto);
    } catch (e) {
      return { mal: e.message };
    }
    return { nombre: path.basename(f).replace(/\.conf$/i, ''), texto };
  },
  /// Guarda una VPN propia y la enciende. Devuelve qué está mal, o nada.
  'vpn-propia': async x => {
    try {
      await R.pon(M.pon(x || {}));
      return '';
    } catch (e) {
      return e.message;
    }
  },
  'vpn-quita': async (c, { v }) => {
    if (!M.es(c)) return;
    const { response } = await dialog.showMessageBox(v.w, {
      message: t('comun.quitarEso', { nombre: M.nombre(c) }),
      detail: t('vpn.quitarNota'),
      buttons: [t('comun.quitar'), t('comun.cancelar')],
      cancelId: 1,
    });
    if (response) return;
    if (R.pais() === c) await R.pon('');
    M.quita(c);
  },
  'pais-abre': async c => {
    if (!O.estado().lista.some(x => x.pais === c)) return;
    await T.ponPais(c);
    V.conTor();
  },
  // Las de adultos y apuestas solo se entregan si se han pedido. En las que se abren normal, el escudo es el de siempre, no el de la lista.
  mayores: () => {
    const d = D.datos(),
      todas = d.mayores === true;
    return {
      lista: D.mayores()
        .filter(x => todas || !D.oculta(x))
        .map(x => (x.modo === 'normal' ? { ...x, escudo: E.encendido(x.url) } : x)),
      todas,
      propia: !!d.listaMayores,
      orden: d.ordenMayores,
    };
  },
  'mayores-escudo': u => {
    if (D.deLista(String(u))) E.cambiar(String(u), false);
  },
  'mayores-orden': x => {
    D.datos().ordenMayores = x === 'nombre' ? 'nombre' : 'categoria';
    D.guardar();
  },
  /// La lista la cambia el usuario a su gusto; con null vuelve la de Ruster. Devuelve qué está mal, si algo lo está.
  'mayores-pon': x => {
    const d = D.datos(),
      m = new Map(),
      antes = new Map(D.mayores().map(y => [y.url, y])),
      habia = new Set(D.mayores().map(y => y.cat)),
      ocultas = new Set(d.catsOcultas);
    for (const y of (x || []).slice(0, 1000)) {
      let u = String(y.url).trim();
      if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(u)) u = 'https://' + u;
      if (!D.origen(u) || !/[^.]\.[^.]/.test(new URL(u).hostname))
        return t('privado.noEsWeb', { texto: String(y.url).slice(0, 80) });
      u = new URL(u).href;
      if (!m.has(u))
        m.set(u, {
          url: u,
          modo: ['tor', 'normal'].includes(y.modo) ? y.modo : 'incognito',
          escudo: y.escudo !== false,
          cat: categoria(y.cat),
        });
    }
    // Una categoría oculta sigue oculta aunque se le cambie el nombre.
    for (const y of m.values())
      if (antes.has(y.url) && D.oculta(antes.get(y.url)) && !habia.has(y.cat)) ocultas.add(y.cat);
    // Lo que no se está enseñando no viene en la lista: se queda como estaba.
    const calladas = d.mayores === true ? [] : D.mayores().filter(D.oculta);
    if (x || d.listaMayores) {
      const l = x ? [...m.values()] : calladas.length ? D.deSerie().filter(y => !D.oculta(y)) : null;
      d.listaMayores = l && [...l, ...calladas.filter(y => !l.some(z => z.url === y.url))];
    }
    const quedan = new Set((d.listaMayores || []).map(y => y.cat));
    d.catsOcultas = [...ocultas].filter(k => quedan.has(k));
    D.olvidaReservadas();
    C.olvidaVisitas();
    return '';
  },
  'mayores-si': x => {
    D.datos().mayores = x === true;
    D.guardar();
  },
  'abre-lista': (u, { v }) => {
    const x = D.deLista(String(u));
    if (x?.modo === 'normal') v.nueva(String(u), { tras: v.actual });
    else if (x) V.abreComo(String(u), x.modo);
  },
  iconos: () => A.lista(),
  icono: x => {
    if (A.valido(String(x))) A.pon(String(x));
  },
  'icono-mio': (x, { v }) => A.elige(v.w),
  'listas-ya': async () => {
    try {
      const r = await E.actualizar();
      return r.cambia ? t('escudo.listasPuestas', { n: r.cuantas }) : t('escudo.listasIgual');
    } catch (e) {
      console.error('Listas del escudo:', e.message);
      return t('escudo.listasNo');
    }
  },
  /// Escrita a mano o elegida; vacía, la misma que las demás. Si no existe se crea, y solo la abre su dueño.
  'carpeta-suya': x => {
    const k = SUYA[x?.k];
    if (!k) return { mal: '' };
    let c = String(x.c || '').trim();
    if (!c) {
      D.datos()[k] = '';
      D.guardar();
      return { bien: t('busqueda.laDeSiempre') };
    }
    c = c.replace(/^~(?=[\\/]|$)/, app.getPath('home'));
    if (!path.isAbsolute(c))
      return { mal: t('busqueda.rutaEntera', { ruta: path.join(app.getPath('home'), t('busqueda.carpetaEjemplo')) }) };
    try {
      c = path.normalize(c);
      D.crea(c, 0o700);
      if (!fs.statSync(c).isDirectory()) throw 0;
      fs.accessSync(c, fs.constants.W_OK);
    } catch {
      return { mal: t('busqueda.noAhi') };
    }
    D.datos()[k] = c;
    D.guardar();
    return { bien: t('busqueda.guardada') };
  },
  'carpeta-suya-elige': async (k, { v }) => {
    const r = await dialog.showOpenDialog(v.w, {
      title: k === 'tor' ? t('busqueda.elegirTor') : t('busqueda.elegirIncognito'),
      defaultPath: D.datos()[SUYA[k]] || Ventana.carpetaDescargas(),
      properties: ['openDirectory', 'createDirectory', 'showHiddenFiles'],
    });
    return r.filePaths[0] || '';
  },
  carpeta: async (_, { v }) => {
    const r = await dialog.showOpenDialog(v.w, {
      defaultPath: Ventana.carpetaDescargas(),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.filePaths[0]) {
      D.datos().carpeta = r.filePaths[0];
      D.guardar();
    }
  },
  predeterminado: (x, { v }) => ponDefecto(v),
  pollo: (x, { v }) => v.abre('defecto', { estado: 'feliz' }),
  'favoritos-trae': async (_, { v }) => {
    const f = await elige(v, t('importar.archivoMarcadores'), ['html', 'htm', 'json']);
    return f && anade(leeFavoritos(fs.readFileSync(f, 'utf8')));
  },
  'favoritos-ruster': () => anade(leeFavoritos(fs.readFileSync(rutaRuster(), 'utf8'))),
  'favoritos-saca': async (_, { v }) => {
    const r = await dialog.showSaveDialog(v.w, { defaultPath: t('importar.archivoSalida') + '.html' });
    if (!r.filePath) return;
    fs.writeFileSync(r.filePath, escribeFavoritos(C.marcadores(), C.carpetas()));
    return t('importar.guardados');
  },
  certificado: async (_, { v, p }) => {
    const f = await elige(v, t('importar.certificado'), ['p12', 'pfx']);
    if (!f) return;
    const clave = await v.pide(p, 'prompt', {
      origen: t('importar.certificado'),
      texto: t('importar.claveCertificado'),
      clave: true,
    });
    if (clave === null) return;
    return new Promise(s =>
      app.importCertificate({ certificate: f, password: clave }, r =>
        s(r ? t('importar.certificadoNo') : t('importar.certificadoSi')),
      ),
    );
  },
  borrar: async (x, { v }) => {
    await Q.borra(x);
    v.avisa(t('datos.borrados'));
  },
  /// Las webs que han dejado cookies, y cuáles se conservan al cerrar.
  'webs-datos': () => Q.webs(),
  'web-borra': async (x, { v }) => {
    await Q.borraWeb(String(x));
    v.avisa(t('datos.borrados'));
  },
  'al-salir': x => {
    const d = D.datos();
    if (['historial', 'cookies', 'cache'].includes(x.k)) d.alSalir = { ...d.alSalir, [x.k]: !!x.v };
    Q.apunta();
    D.guardar();
  },
  /// Dice cómo queda, o nada si no es una web.
  conserva: ({ web, si }) => {
    const d = D.datos(),
      n = D.esDireccion(String(web)) ? dominio(D.huesped(D.direccion(String(web)))) : '';
    if (!n) return '';
    d.conservan = d.conservan.filter(x => x !== n);
    if (si) d.conservan = [...d.conservan, n].sort();
    D.guardar();
    return n;
  },
  reintenta: (_, { v, p }) => {
    // Otra vez desde el principio: quizá ahora sí conteste cifrada.
    if (p.sinCifrar) Y.puede(v.ses, !!v.privada, Y.cifra(p.sinCifrar));
    v.recarga();
  },
  /// La página de error, con la VPN de países: la misma web por otra salida.
  'vpn-otra': (_, { v, p }) => R.cambiaSalida() && otraSalida(v, p),
  volver: (_, { v }) => v.atras(),
  /// Una web que no tiene https y el usuario quiere ver igual.
  'sin-cifrar': (u, { v, p }) => {
    if (p.sinCifrar === u) {
      Y.acepta(v.ses, u);
      if (!p.conFormulario) return v.carga(p, Y.descifra(u));
      // Lo escrito no se puede volver a mandar desde aquí: se vuelve al formulario.
      v.atras();
      return v.avisa(t('error.yaPuedes'));
    }
    if (!v.tor || !T.cambiadas.has(u)) return;
    T.sinCifrar.add(new URL(u).host);
    v.carga(p, u.replace('https:', 'http:'));
  },
  'fraude-entra': (_, { v, p }) => {
    // Solo desde su aviso, y una vez.
    const f = p.fraude;
    p.fraude = null;
    if (!f || p.url !== f.u) return;
    H.deja(f.u);
    v.carga(p, f.u);
  },
  'fraude-buena': (_, { v, p }) => p.fraude?.real && v.carga(p, `https://${p.fraude.real}/`),
  confiar: (u, { v, p }) => {
    const h = D.huesped(u);
    if (p.malCertificado === h) {
      Ventana.confiadas.add(h);
      v.carga(p, u);
    }
  },
};
const rutaRuster = () => path.join(app.getPath('home'), '.local/share/ruster/datos.json');
const anade = l => {
  const n = C.anade(l.filter(x => D.origen(x.url)));
  for (const x of l) if (x.icono) V.ponIcono(x.url, x.icono);
  V.traeIconos(true);
  return n ? t('importar.anadidos', { n }) : t('importar.nada');
};
const DE_ERROR = ['reintenta', 'volver', 'sin-cifrar', 'confiar', 'vpn-otra', 'fraude-entra', 'fraude-buena'];
ipcMain.handle('pagina', (e, o, x) => {
  const y = interno(e);
  // La página de error es la única a la que se llega con una dirección ajena dentro: no puede pedir más que lo suyo.
  if (y?.p && e.senderFrame?.url.startsWith('ruster://error/') && !DE_ERROR.includes(o)) return;
  if (y?.p && Object.hasOwn(ORDENES, o)) return ORDENES[o](x, y);
});
module.exports = { ajuste: (k, v) => ORDENES.ajuste({ k, v }) };
