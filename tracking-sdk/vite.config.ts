import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'WebPilot',
      fileName: (format) => `webpilot.${format}.js`,
      formats: ['umd', 'es', 'iife'],
    },
    rollupOptions: {
      output: {
        extend: true,
        exports: 'named',
      },
    },
    minify: 'esbuild',
    sourcemap: true,
  },
});
