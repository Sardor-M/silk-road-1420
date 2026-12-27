import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';

/** Names of the browser's window that are easy to use by mistake when a variable of one's own is missing. */
// prettier-ignore
const TREACHEROUS = [
  'blur', 'close', 'closed', 'event', 'external', 'find', 'focus', 'frames', 'length', 'name', 'open', 'origin', 'parent', 'print',
  'screen', 'scroll', 'status', 'stop', 'toolbar', 'top',
];

/** Finds faults, not matters of taste; how the code looks is Prettier's business. */
export default defineConfig([
  globalIgnores(['dist*/', 'public/', 'shots/']),
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: globals.browser },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-restricted-globals': ['error', ...TREACHEROUS],
      'no-unreachable-loop': 'error',
      'no-self-compare': 'error',
      'no-template-curly-in-string': 'error',
      'no-alert': 'error',
      'no-var': 'error',
      'array-callback-return': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  { files: ['**/worker.js'], languageOptions: { globals: globals.worker } },
  {
    // these run in Node, but hand functions to a page, where the browser's names and the site's own handle exist
    files: ['tools/**', 'tests/**', '*.config.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, __app: 'readonly' } },
  },
]);
