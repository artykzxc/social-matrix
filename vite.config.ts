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
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'vendor-three', test: /[\\/]node_modules[\\/]three[\\/]/ },
            { name: 'vendor-d3', test: /[\\/]node_modules[\\/](?:d3(?:-[^\/]+)?|internmap|delaunator|robust-predicates)[\\/]/ },
            { name: 'vendor-gsap', test: /[\\/]node_modules[\\/]gsap[\\/]/ },
            { name: 'vendor-reveal', test: /[\\/]node_modules[\\/]reveal\.js[\\/]/ },
          ],
        },
      },
    },
  },
});
