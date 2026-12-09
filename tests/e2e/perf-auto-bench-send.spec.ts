import { test, expect } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SWIFT, APP } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * PERF-AUTO-1: a bench link with &send=1 sends the finished report to the QA inbox by itself and shows the code; the
 * report is then readable at /qa/r/<code> with the table rows. Real Node room server (`npm run build:server` first),
 * software GL (the FPS numbers are not a phone's: this proves the delivery, not the speed).
 */
const PORT = 3911;
let srv: ChildProcess;
test.beforeAll(async () => {
  srv = spawn('node', ['server/dist/tf2.mjs'], { env: { ...process.env, PORT: String(PORT), TF_TEST: '1', TF_DATA: mkdtempSync(join(tmpdir(), 'tf2-bench-send-')) }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 1500));
});
test.afterAll(() => srv.kill());

test('bench &send=1 delivers the report to the QA inbox and shows the code', async () => {
  test.setTimeout(300_000);
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${APP}?gpu=1&bench=1&secs=4&tier=medium&spots=camp&send=1&server=ws://127.0.0.1:${PORT}/tf-ws`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as any).__tfBench?.done === true, null, { timeout: 240_000, polling: 1000 });
  await expect(page.locator('#benchSend')).toContainText(/Sent ✓ QA-[A-Z2-9]{4}-[A-Z2-9]{4}/, { timeout: 30_000 });
  const code = ((await page.locator('#benchSend').textContent()) ?? '').match(/QA-[A-Z2-9]{4}-[A-Z2-9]{4}/)![0];
  const rec: any = await (await fetch(`http://127.0.0.1:${PORT}/qa/r/${code}`)).json();
  expect(rec.cats).toEqual(['gfx']);
  expect(rec.text).toContain('WD BENCH');
  expect(rec.text).toMatch(/\| 956x440 @/);
  await page.screenshot({ path: 'docs/shots/perf-auto-bench-send-956x440.png' });
  await browser.close();
});
