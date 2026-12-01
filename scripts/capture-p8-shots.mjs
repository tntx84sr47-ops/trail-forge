#!/usr/bin/env node
/** Capture P8/P11 evidence shots at 844×390 via Playwright. */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('docs/shots');
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.TF_URL || 'http://127.0.0.1:4851/';

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => !!(window).__tf?.command, null, { timeout: 90000 });
await page.waitForTimeout(1500);

async function shot(name, prep) {
  if (prep) await page.evaluate(prep);
  await page.waitForTimeout(900);
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, type: 'png' });
  console.log('wrote', file, fs.statSync(file).size);
}

await shot('P8-report.png', () => {
  window.__tf.command({ type: 'newGame', mapId: 'moontrail', character: 'hero' });
  window.__tf.command({ type: 'openPanel', panel: 'report' });
});

await shot('P8-whats-new.png', () => {
  window.__tf.command({ type: 'openPanel', panel: 'whatsnew' });
});

await shot('P11-coop-child.png', () => {
  window.__tf.command({ type: 'coopSeat', seat: 'child' });
  window.__tf.command({ type: 'helperSend', kind: 'goal', payload: 'Gather wood' });
  window.__tf.command({ type: 'openPanel', panel: null });
});

await shot('P11-photo.png', () => {
  window.__tf.command({ type: 'openPanel', panel: 'photo' });
});

await shot('P9-parental.png', () => {
  window.__tf.command({ type: 'openPanel', panel: 'parental' });
});

await browser.close();
console.log('P8/P11 shots done');
