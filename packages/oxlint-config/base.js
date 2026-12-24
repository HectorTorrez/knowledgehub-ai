import cloudflare from '@cloudflare/oxlint-config';
import { defineConfig } from 'oxlint';

const styleRulesNotAdopted = {
  'import/consistent-type-specifier-style': 'off',
  'import/no-namespace': 'off',
  'typescript/array-type': 'off',
  'typescript/no-unnecessary-type-assertion': 'off',
  'unicorn/catch-error-name': 'off',
  'unicorn/consistent-function-scoping': 'off',
  'unicorn/numeric-separators-style': 'off',
  'unicorn/prefer-at': 'off',
  'unicorn/prefer-single-call': 'off',
  'unicorn/prefer-string-raw': 'off',
  'unicorn/prefer-string-replace-all': 'off',
  'unicorn/text-encoding-identifier-case': 'off',
  '@nkzw/no-instanceof': 'off',
  curly: 'off',
  'quality/no-array-filter-map': 'off',
  'quality/no-conditional-empty-object-spread': 'off',
};

const typeSafetyRulesPendingCleanup = {
  'quality/no-chained-type-assertions': 'off',
  'quality/no-unknown-returns': 'off',
  'quality/no-unsafe-dictionary-type': 'off',
  'typescript/no-non-null-assertion': 'off',
  'typescript/no-unsafe-argument': 'off',
  'typescript/no-unsafe-assignment': 'off',
  'typescript/no-unsafe-call': 'off',
  'typescript/no-unsafe-member-access': 'off',
  'typescript/no-unsafe-return': 'off',
  'typescript/no-unsafe-type-assertion': 'off',
};

export default defineConfig({
  extends: [cloudflare],
  options: cloudflare.options,
  env: { builtin: true },
  ignorePatterns: [
    ...cloudflare.ignorePatterns,
    '**/dist/**',
    '**/build/**',
    '**/.output/**',
    '**/.tanstack/**',
    '**/coverage/**',
    '**/node_modules/**',
    '**/*.gen.ts',
  ],
  rules: {
    ...styleRulesNotAdopted,
    ...typeSafetyRulesPendingCleanup,
    eqeqeq: ['error', 'always', { null: 'ignore' }],
    'no-unassigned-vars': 'error',
    'typescript/no-namespace': 'error',
    'typescript/no-this-alias': 'error',
  },
  overrides: [
    {
      files: ['**/*.{ts,tsx,mts,cts}'],
      rules: {
        'typescript/consistent-type-imports': [
          'error',
          { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
        ],
        'no-unused-vars': [
          'error',
          {
            argsIgnorePattern: '^_',
            varsIgnorePattern: '^_',
            caughtErrorsIgnorePattern: '^_',
          },
        ],
      },
    },
  ],
});
