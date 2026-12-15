import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
        manualChunks(id) {
          if (id.includes('node_modules/three/examples/')) {
            return 'vendor-three-addons';
          }
          if (id.includes('node_modules/three/')) {
            return 'vendor-three';
          }
          if (id.includes('node_modules/gsap/')) {
            return 'vendor-gsap';
          }
          if (
            id.includes('/src/packages/sanctuary/lib/craft/') ||
            id.includes('/src/packages/sanctuary/lib/act1-taizipo/') ||
            id.includes('/src/packages/sanctuary/lib/act2-zixiao/')
          ) {
            return 'sanctuary-core';
          }
          if (
            id.includes('/src/packages/sanctuary/lib/acts34/') ||
            id.includes('/src/packages/sanctuary/lib/recall/') ||
            id.includes('/src/packages/sanctuary/lib/ip-apparitions/')
          ) {
            return 'sanctuary-summit';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: false,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: false,
  },
});
