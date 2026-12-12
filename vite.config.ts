import { defineConfig } from 'vite';

export default defineConfig({
  base: './',

  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },

  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
  },

  preview: {
    host: 'localhost',
    port: 4173,
  },

  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
  },
});
