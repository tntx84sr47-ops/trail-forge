import { defineConfig } from 'vite';
import { attachCoop } from './server/coop.js';

// One command runs the game AND the shared multiplayer world (WebSocket on /coop-ws).
const coop = () => ({
  name: 'wild-trail-coop',
  configureServer(s) { if (s.httpServer) attachCoop(s.httpServer); },
  configurePreviewServer(s) { if (s.httpServer) attachCoop(s.httpServer); },
});

export default defineConfig({
  base: './', // relative paths: works from any sub-path (GitHub Pages)
  plugins: [coop()],
  server: { host: '0.0.0.0', port: 3847, strictPort: true },
  preview: { host: '0.0.0.0', port: 3847, strictPort: true },
  build: {
    // Single-file Three.js game with embedded assets.
    chunkSizeWarningLimit: 20000,
  },
});
