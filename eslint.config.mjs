import js from '@eslint/js';
import globals from 'globals';

/// Caza errores, no estilo: del estilo se encarga Prettier.
const reglas = {
  ...js.configs.recommended.rules,
  'no-empty': ['error', { allowEmptyCatch: true }],
  'no-unused-vars': [
    'error',
    { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true, varsIgnorePattern: '^_' },
  ],
  'no-control-regex': 'off',
  'no-cond-assign': 'off',
};
export default [
  {
    ignores: [
      'app/preload.js',
      'app/downloads/webtorrent.js',
      'app/pdf/pdf-lib.min.js',
      'app/extensions/generated/',
      'app/reading/readability/',
      '**/node_modules/',
      '**/target/',
      'dist/',
      'tests/screenshots/',
    ],
  },
  {
    files: ['app/**/*.js', 'tests/**/*.js', 'windows7/*.js', 'inject/torrent/*.{js,cjs}'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: reglas,
  },
  {
    files: [
      'scripts/*.mjs',
      'tests/**/*.mjs',
      'packaging/*.mjs',
      'inject/torrent/*.mjs',
      '*.mjs',
      'inject/torrent/{entry,empty}.js',
    ],
    languageOptions: { sourceType: 'module', globals: globals.node },
    rules: reglas,
  },
  // La landing, y lo que hace sus capturas.
  {
    files: ['web/page.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
    rules: reglas,
  },
  {
    files: ['web/*.cjs'],
    languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, R: 'readonly' } },
    rules: reglas,
  },
  // Lo que corre dentro de una ventana.
  {
    files: [
      'app/ui/{broken-site-bar,side-panel-bar,toolbar,panel,qr,voice-bar,capture-area,download-rows,drawings,field-menu,subtitles}.js',
      'app/claude/page-control.js',
      'app/reading/{extract,marks}.js',
      'app/pages/reader.js',
    ],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, ruster: 'readonly', t: 'readonly', codigoQR: 'readonly', Filas: 'off' },
    },
    rules: reglas,
  },
  {
    files: ['tests/e2e/*.js'],
    languageOptions: { globals: { ...globals.browser, ruster: 'readonly', R: 'readonly', lista: 'readonly' } },
  },
  { files: ['app/ui/download-rows.js'], rules: { 'no-unused-vars': 'off' } }, // «Filas» se usa desde el panel y desde ruster://descargas/.
  { files: ['app/ui/{drawings,field-menu}.js'], rules: { 'no-unused-vars': 'off' } }, // «Dibujos» y «Casilla», desde la barra y el panel.
  {
    files: ['tests/e2e/{extension,extension-api,extension-limits}/{background,content,offscreen,popup}.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, browser: 'readonly', chrome: 'readonly' } },
  },
  { files: ['app/ui/panel.js'], languageOptions: { globals: { Filas: 'readonly', Dibujos: 'readonly' } } },
  { files: ['app/ui/toolbar.js'], languageOptions: { globals: { Dibujos: 'readonly', Casilla: 'readonly' } } },
  // Vale para el proceso principal y para las páginas.
  {
    files: ['app/i18n/t.js'],
    languageOptions: { globals: { ...globals.node, document: 'readonly', ruster: 'readonly' } },
  },
  // Las páginas internas: pages/serve.js las junta, y cada una ve lo de common.js.
  {
    files: ['app/pages/**/*.js'],
    ignores: ['app/pages/{serve,handlers,home-handlers,extension-handlers,reader}.js', 'app/pages/home/'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ruster: 'readonly',
        Filas: 'readonly',
        di: 'readonly',
        main: 'readonly',
        qui: 'readonly',
        t: 'readonly',
        T: 'readonly',
        el: 'readonly',
        avisa: 'readonly',
        fila: 'readonly',
        txt: 'readonly',
        bot: 'readonly',
        quita: 'readonly',
        nada: 'readonly',
        web: 'readonly',
        ico: 'readonly',
        ver: 'readonly',
        pagina: 'readonly',
        SECCIONES: 'readonly',
        seccion: 'readonly',
        aj: 'readonly',
        int: 'readonly',
        filaIdioma: 'readonly',
      },
    },
    rules: reglas,
  },
  {
    files: ['app/pages/common.js', 'app/pages/settings/{common,language}.js'],
    rules: { 'no-unused-vars': 'off', 'no-redeclare': 'off' },
  },
  // La de inicio, igual, pero con sus propias piezas: cada una usa lo de las otras.
  {
    files: ['app/pages/home/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...Object.fromEntries(
          [
            ...[
              'ruster',
              't',
              'di',
              '$',
              'el',
              'TRAZOS',
              'COLORES',
              'DE_COLUMNA',
              'dibujo',
              'icoColumna',
              'boton',
              'dominio',
              'icono',
            ],
            ...['traeIconos', 'avisa', 'cierraMenu', 'menu', 'menuDe', 'cuadro', 'campo', 'elige'],
            ...['eligeColor', 'muestras', 'alCerrarAlgo', 'trae', 'haz', 'deshaz', 'alPulsar', 'opcionesPagina'],
            ...['cuadroColumna', 'cuadroVista', 'arrastraPagina', 'arrastraColumna', 'recibe', 'ancho'],
          ].map(n => [n, 'readonly']),
        ),
        E: 'writable',
        arrastre: 'writable',
        menuAbierto: 'writable',
        ponTema: 'writable',
      },
    },
    rules: { ...reglas, 'no-unused-vars': 'off', 'no-redeclare': 'off' },
  },
  // Las piezas que junta scripts/inject-bundle.mjs: sueltas no están enteras.
  {
    files: ['inject/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        ...globals.browser,
        ...globals.node,
        __YOUTUBE__: 'readonly',
        __MEDIOS__: 'readonly',
        __VISUAL__: 'readonly',
        __TRADUCIR__: 'readonly',
        __CARTELES__: 'readonly',
        __DISIMULO__: 'readonly',
        __ENLACES__: 'readonly',
        __PASSKEYS__: 'readonly',
        __FLOTANTE__: 'readonly',
        __PDF__: 'readonly',
        __FRAUDE__: 'readonly',
        __DIRECCIONES__: 'readonly',
        direcciones: 'readonly',
        __ESCRITO__: 'readonly',
        __PARAMETROS__: 'readonly',
        __LIMPIADOR__: 'readonly',
        limpiador: 'readonly',
        __REBOTES__: 'readonly',
      },
    },
    rules: reglas,
  },
  {
    files: ['app/ui/subtitles-audio.js'],
    languageOptions: { sourceType: 'script', globals: globals.audioWorklet },
    rules: reglas,
  },
  // Lo que unas piezas toman de otras.
  { files: ['inject/cosmetic.js'], languageOptions: { globals: { hojaPropia: 'readonly', descuelga: 'readonly' } } },
  {
    files: ['inject/notices.js'],
    languageOptions: { globals: { M: 'readonly', suelta: 'readonly' } },
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^descuelga$', caughtErrors: 'none' }] },
  },
  { files: ['inject/unnoticed.js'], languageOptions: { globals: { sin: 'readonly' } } },
  { files: ['inject/scam.js'], languageOptions: { globals: { ipcRenderer: 'readonly', mundo: 'readonly' } } },
  {
    files: ['inject/passkeys.js'],
    languageOptions: { globals: { pide: 'readonly', fin: 'readonly', movil: 'readonly', aqui: 'readonly' } },
  },
  {
    files: ['inject/address-fields.js'],
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^CAMPOS$', caughtErrors: 'none' }] },
  },
  {
    files: ['inject/addresses.js'],
    languageOptions: {
      globals: {
        ...Object.fromEntries(
          ['CAMPOS', 'ipcRenderer', 'claveDe', 'visible', 'pon', 'ancla', 'espera'].map(n => [n, 'readonly']),
        ),
        direcciones: 'off',
      },
    },
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^direcciones$', caughtErrors: 'none' }] },
  },
  { files: ['inject/pdf.js'], languageOptions: { globals: { chrome: 'readonly' } } },
  {
    files: ['inject/floating.js', 'inject/translate.js', 'inject/typing.js'],
    languageOptions: { globals: { ipcRenderer: 'readonly' } },
  },
];
