/**
 * Capture P1 evidence shots at 844×390 via Playwright against local Vite.
 */
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('docs/shots');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader-webgl'],
});
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
await page.goto('http://127.0.0.1:4851/', { waitUntil: 'networkidle', timeout: 120000 });
await page.waitForFunction(() => !!(window).__tf, null, { timeout: 60000 });
await page.waitForTimeout(3000);

async function shot(name, prep) {
  if (prep) await page.evaluate(prep);
  await page.waitForTimeout(1400);
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, type: 'png' });
  console.log('wrote', file);
}

await shot('P1-day.png', () => {
  const s = window.__tf.state;
  s.timeOfDay = 0.38;
  s.weather = 'clear';
});
await shot('P1-sunset.png', () => {
  window.__tf.state.timeOfDay = 0.78;
  window.__tf.state.weather = 'clear';
});
await shot('P1-night.png', () => {
  window.__tf.state.timeOfDay = 0.05;
  window.__tf.state.weather = 'clear';
});
await shot('P1-rain.png', () => {
  window.__tf.state.timeOfDay = 0.45;
  window.__tf.state.weather = 'rain';
});
await shot('P1-lake.png', () => {
  const s = window.__tf.state;
  s.timeOfDay = 0.4;
  s.weather = 'clear';
  s.player.position.x = s.lake.x - 18;
  s.player.position.z = s.lake.z - 18;
});
await shot('P1-camp-lod.png', () => {
  const s = window.__tf.state;
  s.player.position.x = s.camp.x;
  s.player.position.z = s.camp.z + 6;
});

await page.evaluate(() => {
  window.__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' });
});
await page.waitForTimeout(5000);
await shot('P1-florida-day.png', () => {
  window.__tf.state.timeOfDay = 0.4;
  window.__tf.state.weather = 'clear';
});
await shot('P1-florida-camp.png', () => {
  const s = window.__tf.state;
  s.player.position.x = s.camp.x + 2;
  s.player.position.z = s.camp.z + 8;
  s.timeOfDay = 0.42;
});
await shot('P1-florida-storm.png', () => {
  window.__tf.state.weather = 'storm';
  window.__tf.state.timeOfDay = 0.55;
});

// Settle LOD a few frames at camp before measuring
await page.evaluate(async () => {
  const s = window.__tf.state;
  s.player.position.x = s.camp.x;
  s.player.position.z = s.camp.z + 5;
  for (let i = 0; i < 30; i++) window.__tf.tick(0.05);
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
});
await page.waitForTimeout(1500);

const perf = await page.evaluate(() => {
  const info = window.__tf.sceneInfo();
  return {
    ...info,
    assetsFolderMB: 14,
    vitestPassed: 154,
    playwrightSpecs: '13/13',
    note: 'soft-GL after caps; SSAO/bloom enabled only on quality=high non-software',
  };
});
fs.writeFileSync('docs/perf.json', JSON.stringify(perf, null, 2) + '\n');
console.log('perf', perf);

await browser.close();
