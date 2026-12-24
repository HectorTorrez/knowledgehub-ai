import { defineConfig } from 'oxlint';
import base from './base.js';

const compilerRulesPendingCleanup = {
  'react/purity': 'off',
  'react/set-state-in-effect': 'off',
  'react/static-components': 'off',
};

export default defineConfig({
  ...base,
  rules: { ...base.rules, ...compilerRulesPendingCleanup },
  overrides: [
    ...base.overrides,
    {
      files: ['public/**/sw.js'],
      env: { serviceworker: true },
    },
    {
      files: ['**/*.{ts,tsx}'],
      rules: {
        'react/only-export-components': ['warn', { allowConstantExport: true }],
        'typescript/no-misused-promises': [
          'error',
          { checksVoidReturn: { attributes: false } },
        ],
        'typescript/only-throw-error': [
          'error',
          {
            allow: [
              {
                from: 'package',
                package: '@tanstack/router-core',
                name: 'Redirect',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['**/routes/**/*.{ts,tsx}', '**/router.tsx'],
      rules: { 'react/only-export-components': 'off' },
    },
  ],
});
