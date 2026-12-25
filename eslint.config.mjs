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
      'app/webtorrent.js',
      '**/node_modules/',
      '**/target/',
      'instaladores/',
      'pruebas/fotos/',
    ],
  },
  {
    files: ['app/**/*.js', 'pruebas/**/*.js', 'windows7/*.js', 'fuente/torrent/*.{js,cjs}'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: reglas,
  },
  {
    files: [
      'tareas/*.mjs',
      'pruebas/**/*.mjs',
      'empaquetar/*.mjs',
      'fuente/torrent/*.mjs',
      '*.mjs',
      'fuente/torrent/{entrada,nada}.js',
    ],
    languageOptions: { sourceType: 'module', globals: globals.node },
    rules: reglas,
  },
  // Lo que corre dentro de una ventana.
  {
    files: ['app/{banda,interfaz,panel,control,descargas-filas}.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ruster: 'readonly', Filas: 'off' } },
    rules: reglas,
  },
  {
    files: ['pruebas/*.js'],
    languageOptions: { globals: { ...globals.browser, ruster: 'readonly', R: 'readonly', lista: 'readonly' } },
  },
  { files: ['app/descargas-filas.js'], rules: { 'no-unused-vars': 'off' } }, // «Filas» se usa desde el panel y desde ruster://descargas/.
  { files: ['app/panel.js'], languageOptions: { globals: { Filas: 'readonly' } } },
  // Las piezas que junta tareas/guiones.mjs: sueltas no están enteras.
  {
    files: ['fuente/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        ...globals.browser,
        ...globals.node,
        __YOUTUBE__: 'readonly',
        __MEDIOS__: 'readonly',
        __VISUAL__: 'readonly',
        __ENLACES__: 'readonly',
        __PARAMETROS__: 'readonly',
        __REBOTES__: 'readonly',
      },
    },
    rules: reglas,
  },
];
