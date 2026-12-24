import { defineConfig } from 'oxlint';
import base from './base.js';

export default defineConfig({
  ...base,
  overrides: [
    ...base.overrides,
    {
      files: ['**/*.ts'],
      rules: {
        'typescript/no-explicit-any': 'off',
        'typescript/consistent-type-imports': 'off',
      },
    },
  ],
});
