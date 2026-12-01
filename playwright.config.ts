import { defineConfig } from '@playwright/test';

const baseURL = process.env.TF_BASE_URL ?? 'http://127.0.0.1:4851';

export default defineConfig({
  testDir: 'tests',
  testMatch: ['*.spec.ts'],
  timeout: 60_000,
  retries: 0,
  use: {
    baseURL,
    headless: true,
  },
});