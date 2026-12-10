#!/usr/bin/env node
// LEAD WD-8 — triangle breakdown per scene with the local Chrome (software GL): draw calls and triangles do not depend on the GPU.
//   node scripts/perf/tri-probe.mjs [--url http://127.0.0.1:4851/] [--tier high] [--spots camp,village,forest] [--chrome /usr/bin/google-chrome]
import { chromium } from '@playwright/test';
const a = Object.fromEntries(process.argv.slice(2).map((x, i, v) => (x.startsWith('--') ? [x.slice(2), v[i + 1]] : null)).filter(Boolean));
const url = a.url ?? 'http://127.0.0.1:4851/';
const spots = (a.spots ?? 'camp,village,forest').split(',');
const browser = await chromium.launch({ headless: true, executablePath: a.chrome ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const out = [];
for (const spot of spots) {
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${url}?gpu=1&bench=1&secs=40&tier=${a.tier ?? 'high'}&spots=${spot}${a.extra ? '&' + a.extra : ''}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof window.__tfTris === 'function' && window.__tfBench, null, { timeout: 180000, polling: 500 });
  await page.waitForTimeout(Number(a.wait ?? 20000));
  const t = await page.evaluate(() => ({ tri: window.__tfTris() }));
  out.push({ spot, ...t.tri });
  console.log(`\n== ${spot}: ${t.tri.total} tris visible, ${t.tri.cast} of them cast shadows (drawn again in the shadow pass)`);
  for (const r of t.tri.top) console.log('  ' + r);
  if (a['max-tris'] && t.tri.total > Number(a['max-tris'])) { console.log(`  OVER BUDGET: ${t.tri.total} > ${a['max-tris']}`); process.exitCode = 1; }
  await ctx.close();
}
await browser.close();
if (a.json) (await import('node:fs')).writeFileSync(a.json, JSON.stringify(out, null, 1));
