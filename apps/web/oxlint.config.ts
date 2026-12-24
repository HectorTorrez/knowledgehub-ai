import config from '@knowledgehub/oxlint-config/react';
import { defineConfig } from 'oxlint';

export default defineConfig({
  ...config,
  jsPlugins: [
    {
      name: 'project',
      specifier: '@knowledgehub/oxlint-config/restricted-syntax-plugin',
    },
  ],
  overrides: [
    ...(config.overrides ?? []),
    {
      files: ['src/components/ui/**/*.{ts,tsx}'],
      rules: {
        'react/only-export-components': 'off',
      },
    },
    {
      files: ['src/**/*.{ts,tsx}'],
      excludeFiles: [
        'src/lib/webmcp/**',
        'src/hooks/use-webmcp-tool.ts',
        'src/hooks/use-webmcp-tools.ts',
      ],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            patterns: [
              {
                group: ['**/webmcp/**', '**/webmcp'],
                message:
                  'WebMCP is an isolated progressive enhancement. Only the tool-assembly hooks may import it.',
              },
            ],
          },
        ],
      },
    },
    {
      files: ['src/**/*.{ts,tsx}'],
      excludeFiles: ['src/components/ui/**'],
      rules: {
        'project/no-restricted-syntax': [
          'error',
          {
            selector:
              'JSXOpeningElement[name.name="input"]:not(:has(JSXAttribute[name.name="type"][value.value="file"]))',
            message:
              'Use shadcn UI components (Input, Checkbox, Switch, DatePicker, etc.) instead of native <input>.',
          },
          {
            selector:
              'JSXOpeningElement[name.name="Input"]:has(JSXAttribute[name.name="type"][value.value=/^(checkbox|radio|date|time|datetime-local|range)$/])',
            message:
              'Use the dedicated shadcn UI component (Checkbox, DatePicker, Switch, etc.) instead of a native browser-painted <Input>.',
          },
          {
            selector: 'JSXOpeningElement[name.name="select"]',
            message:
              'Use the shadcn Select component from ~/components/ui/select instead of native <select>.',
          },
          {
            selector: 'JSXOpeningElement[name.name="textarea"]',
            message:
              'Use the shadcn Textarea component from ~/components/ui/textarea instead of native <textarea>.',
          },
          {
            selector:
              'JSXOpeningElement[name.name="progress"], JSXOpeningElement[name.name="meter"]',
            message:
              'Use the shadcn Progress component from ~/components/ui/progress instead of native <progress>/<meter>.',
          },
        ],
      },
    },
  ],
});
