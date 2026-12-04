import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { centerOf, launch, tap } from './helpers/touch';

/** G42 assist: minimap tap in world v1. Known dead: .minimap-wrap { pointer-events: none }. Emulation only. */
test('G42: minimap tap in v1', async () => {
  test.setTimeout(240_000);
  mkdirSync('docs/qa', { recursive: true });
  const { page, cdp } = await launch({ width: 844, height: 390 });
  await page.evaluate(() => { document.getElementById('tutSkip')?.click(); (window as any).__tf.goVillageCenter('lakeside'); });
  await page.waitForTimeout(1000);
  const rows: { check: string; status: string; note?: string }[] = [];
  const rec = (check: string, ok: boolean, note?: string) => { rows.push({ check, status: ok ? 'PASS' : 'FAIL', note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${check}${note ? ' :: ' + note : ''}`); };
  const pe = await page.evaluate(() => getComputedStyle(document.getElementById('minimapWrap')!).pointerEvents);
  rec('minimapWrap receives pointer events', pe === 'auto', `pointer-events=${pe}`);
  const before = await page.evaluate(() => document.getElementById('minimapWrap')!.classList.contains('collapsed'));
  await tap(cdp, await centerOf(page, '#minimapWrap'), 70);
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => document.getElementById('minimapWrap')!.classList.contains('collapsed'));
  // near village centre a tap may open the village panel instead of collapsing
  const panel = await page.evaluate(() => (window as any).__tf.game.state.panel);
  rec('real tap on the minimap collapses it or opens the village panel', after !== before || panel === 'village', `collapsed ${before}->${after} panel=${panel}`);
  writeFileSync('docs/qa/g42-minimap-tap.json', JSON.stringify({ rows }, null, 2));
});
