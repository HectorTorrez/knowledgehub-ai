import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import tailwindcss from '@tailwindcss/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 3000,
  },
  resolve: {
    tsconfigPaths: true,
  },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            codeSplitting: {
              groups: [
                {
                  name: 'react',
                  test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                },
              ],
            },
          },
        },
      },
    },
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro({
      compressPublicAssets: true,
      routeRules: {
        '/assets/**': {
          headers: {
            'cache-control': 'public, max-age=31536000, immutable',
          },
        },
        '/favicon.ico': {
          headers: {
            'cache-control': 'public, max-age=604800',
          },
        },
        '/favicon.svg': {
          headers: {
            'cache-control': 'public, max-age=604800',
          },
        },
        '/apple-touch-icon.png': {
          headers: {
            'cache-control': 'public, max-age=604800',
          },
        },
        '/android-chrome-192.png': {
          headers: {
            'cache-control': 'public, max-age=604800',
          },
        },
        '/android-chrome-512.png': {
          headers: {
            'cache-control': 'public, max-age=604800',
          },
        },
        '/og-image.png': {
          headers: {
            'cache-control': 'public, max-age=604800',
          },
        },
      },
    }),
    // React's Vite plugin must come after TanStack Start's plugin.
    viteReact({ compiler: { compilationMode: 'annotation' } }),
  ],
});
