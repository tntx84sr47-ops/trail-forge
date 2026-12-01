import path from 'node:path';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';

function buildSha() {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'dev';
  }
}

export default defineConfig({
  base: './',
  define: {
    __TF_BUILD_SHA__: JSON.stringify(buildSha()),
    __TF_VERSION__: JSON.stringify('1.4.0'),
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, '../shared'),
      '@data': path.resolve(__dirname, '../data'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 4851,
    strictPort: true,
    fs: { allow: [path.resolve(__dirname, '..')] },
  },
  preview: {
    host: '0.0.0.0',
    port: 4851,
    strictPort: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
});
