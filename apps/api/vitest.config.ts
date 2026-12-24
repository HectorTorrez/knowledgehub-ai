import { defineConfig } from 'vitest/config';

const exclude = ['**/node_modules/**', '**/dist/**'];
const pdfLibrarySpecs = [
  'src/processing/*pdf*.spec.ts',
  'src/processing/document-text-extractor.spec.ts',
];

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    setupFiles: ['./test/setup-env.ts'],
    projects: [
      {
        test: {
          name: 'shared-worker',
          include: ['**/*.spec.ts'],
          exclude: [...exclude, ...pdfLibrarySpecs],
          isolate: false,
        },
      },
      {
        test: { name: 'isolated', include: pdfLibrarySpecs, exclude },
      },
    ],
  },
});
