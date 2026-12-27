import { globalIgnores } from 'eslint/config';
import typescript from 'typescript-eslint';

/** Finds a missing await or catch. It has to work out the type of every value, which takes a while, so it runs on its own. */
export default [
  globalIgnores(['dist*/', 'public/', 'shots/']),
  {
    files: ['src/**/*.js'],
    plugins: { typescript: typescript.plugin },
    languageOptions: {
      parser: typescript.parser,
      parserOptions: { project: './jsconfig.json', tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      'typescript/no-floating-promises': 'error',
      'typescript/no-misused-promises': ['error', { checksVoidReturn: false }],
      'typescript/await-thenable': 'error',
    },
  },
];
