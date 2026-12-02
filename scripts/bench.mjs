/* G1 bench runner: node scripts/bench.mjs [url] [out.json] [viewport WxH]
 * Opens ?gpu=1&bench=1, waits for the 5-point flight over low/medium/high and writes the JSON report.
 * On a machine without a GPU this is SwiftShader: draw calls / triangles are real, frame times are not. */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';

const base = process.argv[2] ?? 'http://127.0.0.1:4851/';
const out = process.argv[3] ?? 'docs/bench/latest.json';
const [w, h] = (process.argv[4] ?? '844x390').split('x').map(Number);
const browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader-webgl', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto(`${base}?gpu=1&bench=1&q=medium`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__tfBench?.done === true, null, { timeout: 600_000, polling: 1000 });
const report = await page.evaluate(() => window.__tfBench);
writeFileSync(out, JSON.stringify(report, null, 2));
console.log(out);
for (const t of report.tiers) console.log(t.tier, 'mean', t.meanMs, 'p95', t.p95Ms, 'calls<=', t.maxCalls, 'tris<=', t.maxTriangles);
await browser.close();
