import js from '@eslint/js'
import globals from 'globals'
import eslintConfigPrettier from 'eslint-config-prettier'

export default [
  { ignores: ['node_modules/', 'coverage/', 'teacher/', 'mock/'] },
  js.configs.recommended,

  // Server (Node.js)
  {
    files: [
      'server/**/*.{js,mjs}',
      '*.js',
      'scripts/**/*.mjs',
      'client/dev-server.js',
      'client/scripts/**/*.js',
    ],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.node,
    },
  },

  // Client (browser, ES modules, no build step)
  {
    files: ['client/src/**/*.js', 'client/public/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
    },
  },

  // Client tests run in node with a DOM from happy-dom
  {
    files: ['client/test/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...globals.browser },
    },
  },

  {
    rules: {
      'no-unused-vars': ['error', { args: 'none' }],
    },
  },

  eslintConfigPrettier,
]
