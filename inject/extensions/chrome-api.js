// Lo que falta o no es como en Chrome en el `chrome.*` que ven las extensiones. build.mjs lo mete dentro de lo de la biblioteca,
// que corre antes que la extensión en su proceso de fondo, sus páginas y sus documentos ocultos.
// Un permiso concedido hace que en Chrome exista su apartado: muchas lo usan nada más arrancar y, si no está, no arrancan.
// Lo que Ruster no hace contesta con un error, nunca con un «hecho».
({ chrome, m, llama, acaba, Evento, oculto }) => {
  const tiene = new Set(m.permissions || []),
    pagina = typeof document !== 'undefined',
    pon = (o, k, value) => Object.defineProperty(o, k, { value, configurable: true, enumerable: true, writable: true }),
    completa = (n, o) => {
      if (!chrome[n]) pon(chrome, n, o);
      else for (const [k, f] of Object.entries(o)) if (chrome[n][k] === undefined) pon(chrome[n], k, f);
    },
    cambia = (n, o) => {
      if (!chrome[n]) pon(chrome, n, {});
      for (const [k, f] of Object.entries(o)) pon(chrome[n], k, f);
    },
    pide = (n, ...l) => Object.fromEntries(l.map(k => [k, llama(`${n}.${k}`)])),
    avisos = (n, ...l) => Object.fromEntries(l.map(k => [k, new Evento()])),
    // El último argumento, si es una función, es a quien se contesta.
    contesta =
      f =>
      (...a) => {
        const cb = typeof a.at(-1) === 'function' ? a.pop() : undefined;
        return acaba(new Promise(si => si(f(...a))), cb);
      },
    falla = t =>
      contesta(() => {
        throw Error(t);
      }),
    no = (n, ...l) => Object.fromEntries(l.map(k => [k, falla(`chrome.${n}.${k} no está disponible en Ruster`)]));

  // En un documento oculto, preguntar por el micrófono o la cámara cierra Ruster entero: Electron no lo tiene previsto.
  if (oculto && navigator.mediaDevices) {
    const niega = async () => {
      throw new DOMException('Permission denied', 'NotAllowedError');
    };
    for (const [k, f] of Object.entries({
      enumerateDevices: async () => [],
      getUserMedia: niega,
      getDisplayMedia: niega,
    }))
      pon(MediaDevices.prototype, k, f);
  }
  if (oculto) return;

  // --- lo que hace Ruster (app/extensions/api.js) ---
  cambia('tabs', {
    ...pide('tabs', 'captureVisibleTab', 'move', 'duplicate', 'highlight', 'detectLanguage', 'getZoom', 'setZoom'),
    ...no('tabs', 'group', 'ungroup', 'discard'),
    TAB_ID_NONE: -1,
    TAB_INDEX_NONE: -1,
  });
  cambia('contextMenus', pide('contextMenus', 'update'));
  completa('contextMenus', { ACTION_MENU_TOP_LEVEL_LIMIT: 6 });
  completa('action', avisos('action', 'onUserSettingsChanged'));
  completa('notifications', avisos('notifications', 'onPermissionLevelChanged', 'onShowSettings'));
  completa('windows', {
    WindowState: { NORMAL: 'normal', MINIMIZED: 'minimized', MAXIMIZED: 'maximized', FULLSCREEN: 'fullscreen' },
    WindowType: { NORMAL: 'normal', POPUP: 'popup', PANEL: 'panel', APP: 'app', DEVTOOLS: 'devtools' },
    CreateType: { NORMAL: 'normal', POPUP: 'popup', PANEL: 'panel' },
  });
  // El de Electron cierra Ruster entero si hay abierta una página de la extensión.
  cambia('runtime', { getContexts: llama('runtime.getContexts') });
  if (tiene.has('downloads'))
    cambia('downloads', {
      ...pide('downloads', 'download', 'search', 'cancel', 'pause', 'resume', 'erase', 'show', 'showDefaultFolder'),
      ...no('downloads', 'open', 'removeFile', 'acceptDanger', 'getFileIcon'),
      setUiOptions: contesta(() => {}),
      onCreated: new Evento('downloads.onCreated'),
      onChanged: new Evento('downloads.onChanged'),
    });
  if (tiene.has('identity'))
    completa('identity', {
      ...pide('identity', 'launchWebAuthFlow'),
      getRedirectURL: (p = '') => `https://${chrome.runtime.id}.chromiumapp.org/${String(p).replace(/^\//, '')}`,
      getAuthToken: falla('The user is not signed in.'), // Ruster no tiene cuenta de Google propia.
      getProfileUserInfo: contesta(() => ({ email: '', id: '' })),
      getAccounts: contesta(() => []),
      removeCachedAuthToken: contesta(() => {}),
      clearAllCachedAuthTokens: contesta(() => {}),
      onSignInChanged: new Evento(),
      AccountStatus: { SYNC: 'SYNC', ANY: 'ANY' },
    });
  if (tiene.has('sidePanel'))
    completa('sidePanel', {
      ...pide('sidePanel', 'open', 'close', 'setOptions', 'getOptions', 'setPanelBehavior', 'getPanelBehavior'),
      getLayout: contesta(() => ({ side: 'right' })),
      onOpened: new Evento('sidePanel.onOpened'),
      onClosed: new Evento('sidePanel.onClosed'),
      Side: { LEFT: 'left', RIGHT: 'right' },
    });

  // --- ajustes: se leen, pero los manda Ruster ---
  const ajuste = value => ({
      get: contesta(() => ({ value, levelOfControl: 'not_controllable' })),
      set: falla('This setting is not controllable'),
      clear: contesta(() => {}),
      onChange: new Evento(),
    }),
    ajustes = (o, v) => Object.fromEntries(o.map(k => [k, ajuste(v)]));
  if (tiene.has('privacy'))
    pon(chrome, 'privacy', {
      network: {
        networkPredictionEnabled: ajuste(false),
        webRTCIPHandlingPolicy: ajuste('default'),
      },
      services: ajustes(
        [
          'alternateErrorPagesEnabled',
          'autofillAddressEnabled',
          'autofillCreditCardEnabled',
          'autofillEnabled',
          'passwordSavingEnabled',
          'safeBrowsingEnabled',
          'safeBrowsingExtendedReportingEnabled',
          'searchSuggestEnabled',
          'spellingServiceEnabled',
          'translationServiceEnabled',
        ],
        false,
      ),
      websites: ajustes(
        [
          'adMeasurementEnabled',
          'doNotTrackEnabled',
          'fledgeEnabled',
          'hyperlinkAuditingEnabled',
          'protectedContentEnabled',
          'referrersEnabled',
          'relatedWebsiteSetsEnabled',
          'thirdPartyCookiesAllowed',
          'topicsEnabled',
        ],
        false,
      ),
      IPHandlingPolicy: {
        DEFAULT: 'default',
        DEFAULT_PUBLIC_AND_PRIVATE_INTERFACES: 'default_public_and_private_interfaces',
        DEFAULT_PUBLIC_INTERFACE_ONLY: 'default_public_interface_only',
        DISABLE_NON_PROXIED_UDP: 'disable_non_proxied_udp',
      },
    });

  // --- lo que Ruster no hace ---
  // `userScripts` no va aquí: en Chrome tampoco existe hasta que se activa a mano, y ellas ya cuentan con eso.
  const SIN = {
    bookmarks: [
      'create get getChildren getRecent getSubTree getTree move remove removeTree search update',
      'onChanged onChildrenReordered onCreated onImportBegan onImportEnded onMoved onRemoved',
    ],
    browsingData: [
      'remove removeAppcache removeCache removeCacheStorage removeCookies removeDownloads removeFileSystems removeFormData removeHistory removeIndexedDB removeLocalStorage removePasswords removeServiceWorkers removeWebSQL settings',
      '',
    ],
    debugger: ['attach detach getTargets sendCommand', 'onDetach onEvent'],
    desktopCapture: ['chooseDesktopMedia cancelChooseDesktopMedia', ''],
    fontSettings: [
      'clearDefaultFixedFontSize clearDefaultFontSize clearFont clearMinimumFontSize getDefaultFixedFontSize getDefaultFontSize getFont getFontList getMinimumFontSize setDefaultFixedFontSize setDefaultFontSize setFont setMinimumFontSize',
      'onDefaultFixedFontSizeChanged onDefaultFontSizeChanged onFontChanged onMinimumFontSizeChanged',
    ],
    gcm: ['register send unregister', 'onMessage onMessagesDeleted onSendError'],
    history: ['addUrl deleteAll deleteRange deleteUrl getVisits search', 'onVisitRemoved onVisited'],
    pageCapture: ['saveAsMHTML', ''],
    readingList: ['addEntry query removeEntry updateEntry', 'onEntryAdded onEntryRemoved onEntryUpdated'],
    search: ['query', ''],
    sessions: ['getDevices getRecentlyClosed restore', 'onChanged'],
    tabCapture: ['capture getCapturedTabs getMediaStreamId', 'onStatusChanged'],
    tabGroups: ['get move query update', 'onCreated onMoved onRemoved onUpdated'],
    tts: ['getVoices isSpeaking pause resume speak stop', 'onVoicesChanged'],
  };
  for (const [n, [f, e]] of Object.entries(SIN))
    if (tiene.has(n))
      completa(n, {
        ...no(n, ...f.split(' ')),
        ...avisos(n, ...e.split(' ').filter(Boolean)),
      });
  // Lo que miran sin contar con que falle.
  if (tiene.has('fontSettings')) cambia('fontSettings', { getFontList: contesta(() => []) });
  if (tiene.has('tabCapture')) cambia('tabCapture', { getCapturedTabs: contesta(() => []) });
  const DE_SERIE = {
    automaticDownloads: 'ask',
    camera: 'ask',
    clipboard: 'ask',
    location: 'ask',
    microphone: 'ask',
    notifications: 'ask',
    popups: 'block',
  };
  if (tiene.has('contentSettings'))
    completa(
      'contentSettings',
      Object.fromEntries(
        'autoVerify automaticDownloads camera clipboard cookies images javascript location microphone notifications popups sound'
          .split(' ')
          .map(k => [
            k,
            {
              ...no('contentSettings.' + k, 'set'),
              get: contesta(() => ({ setting: DE_SERIE[k] || 'allow' })),
              clear: contesta(() => {}),
              getResourceIdentifiers: contesta(() => []),
            },
          ]),
      ),
    );
  if (tiene.has('declarativeContent')) {
    const o = { onPageChanged: new Evento() };
    for (const k of ['PageStateMatcher', 'RequestContentScript', 'SetIcon', 'ShowAction', 'ShowPageAction'])
      o[k] = function (x) {
        Object.assign(this, x);
      };
    completa('declarativeContent', o);
  }
  if (m.omnibox)
    completa('omnibox', {
      setDefaultSuggestion: contesta(() => {}),
      ...avisos(
        'omnibox',
        'onDeleteSuggestion',
        'onInputCancelled',
        'onInputChanged',
        'onInputEntered',
        'onInputStarted',
      ),
      OnInputEnteredDisposition: {
        CURRENT_TAB: 'currentTab',
        NEW_BACKGROUND_TAB: 'newBackgroundTab',
        NEW_FOREGROUND_TAB: 'newForegroundTab',
      },
    });

  // Ruster no deja abrir programas del equipo: lo mismo que contesta Chrome si el programa no está instalado.
  const SIN_PROGRAMA = 'Specified native messaging host not found.';
  if (tiene.has('nativeMessaging'))
    cambia('runtime', {
      sendNativeMessage: falla(SIN_PROGRAMA),
      connectNative: name => {
        const onDisconnect = new Evento();
        let vivo = true;
        const p = {
          name,
          onDisconnect,
          onMessage: new Evento(),
          disconnect: () => (vivo = false),
          postMessage() {
            if (!vivo) throw Error('Attempting to use a disconnected port object');
          },
        };
        setTimeout(() => {
          if (!vivo) return;
          vivo = false;
          acaba(Promise.reject(Error(SIN_PROGRAMA)), () => onDisconnect.avisa(p));
        });
        return p;
      },
    });

  // Una página suya se ve al menos a sí misma. Las demás no se pueden dar desde aquí.
  const ventanita = m.action?.default_popup,
    esVentanita =
      pagina &&
      !!ventanita &&
      location.pathname === new URL(ventanita, location.origin).pathname &&
      Math.max(innerWidth, 1) <= 800;
  pon(chrome.extension, 'getViews', o =>
    pagina && (!o?.type || o.type === (esVentanita ? 'popup' : 'tab')) ? [globalThis] : [],
  );

  // `browser` es de Chromium y le falta todo lo que se le ha puesto a `chrome`. Quien lo encuentra no usa el otro.
  const b = globalThis.browser;
  if (b)
    for (const k of Object.getOwnPropertyNames(chrome)) {
      if (k === 'runtime' && b.runtime) {
        // Este se deja: en él, contestar a un mensaje con una promesa también vale.
        for (const f of ['getContexts', 'openOptionsPage', 'sendNativeMessage', 'connectNative'])
          if (chrome.runtime[f]) pon(b.runtime, f, chrome.runtime[f]);
      } else if (b[k] !== chrome[k] && !['app', 'csi', 'loadTimes'].includes(k)) pon(b, k, chrome[k]);
    }
};
