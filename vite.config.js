import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 3847,
    strictPort: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3847,
    strictPort: true,
  },
  build: {
    // Single-file Three.js game with embedded assets.
    chunkSizeWarningLimit: 20000,
  },
});
