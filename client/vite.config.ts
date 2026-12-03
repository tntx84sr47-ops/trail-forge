import fs from 'node:fs';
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

function serverUrl() {
  const fromEnv = (process.env.VITE_TF_SERVER ?? '').trim();
  if (fromEnv) return fromEnv;
  try {
    const file = fs.readFileSync(path.resolve(__dirname, '../server/cf/server-url.txt'), 'utf8');
    return file.split('\n').map((l) => l.trim()).find((l) => l && !l.startsWith('#')) ?? '';
  } catch {
    return '';
  }
}

function loadingTips() {
  const file = path.resolve(__dirname, '../data/story/tips.json');
  const tips = (JSON.parse(fs.readFileSync(file, 'utf8')).tips as { ru: string; en: string }[]).map((t) => ({ ru: t.ru, en: t.en }));
  return {
    name: 'tf-loading-tips',
    transformIndexHtml: (html: string) => html.replace('/*__TF_TIPS__*/[]', () => JSON.stringify(tips).replace(/</g, '\\u003c')),
  };
}

export default defineConfig({
  plugins: [loadingTips()],
  base: './',
  define: {
    'import.meta.env.VITE_TF_SERVER': JSON.stringify(serverUrl()),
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
