#!/usr/bin/env node
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('docs/shots');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
await page.goto('http://127.0.0.1:4851/', { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction(() => !!(window).__tf?.command, null, { timeout: 90000 });
await page.waitForTimeout(2500);

await page.evaluate(() => {
  window.__tf.command({ type: 'newGame', mapId: 'moontrail', character: 'hero' });
  window.__tf.command({ type: 'openPanel', panel: null });
});
await page.waitForTimeout(2000);

// Walk forward so walk anim is visible
await page.evaluate(async () => {
  for (let i = 0; i < 45; i++) {
    window.__tf.command({ type: 'move', x: 0, z: 1, sprint: false });
    window.__tf.tick(1 / 30);
  }
});
await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, 'fix-walk.png'), type: 'png' });
console.log('wrote fix-walk.png');

// Idle after stop
await page.evaluate(async () => {
  for (let i = 0; i < 20; i++) {
    window.__tf.command({ type: 'move', x: 0, z: 0 });
    window.__tf.tick(1 / 30);
  }
});
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(OUT, 'fix-idle.png'), type: 'png' });
console.log('wrote fix-idle.png');

await page.screenshot({ path: path.join(OUT, 'fix-tutorial.png'), type: 'png' });
console.log('wrote fix-tutorial.png');

await browser.close();
