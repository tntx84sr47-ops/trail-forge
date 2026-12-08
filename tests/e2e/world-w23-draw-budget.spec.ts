/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';
import { drawCensus, censusLines } from './helpers/draw-census';
import { callsByOwner, overBudget, DRAW_BUDGET, FRAME_BUDGET } from '../../client/src/render/world2/draw-budget';

/**
 * W23 (S-c765836, WORLD owns the 150-call frame budget): exact draw calls per system at fixed spots in the real client,
 * world v1 and v2, Low / Medium / High, 956x440, emulated touch, headless with ?gpu (the phone render path: full
 * content, shadows on Medium+; counts, not timings).
 * Gate: every frame ≤ 150 calls (shadow pass included) and WORLD's own systems within their share. Other owners over
 * their share are listed (docs/world/draw-census.json → DRAW-BUDGET.md) and sent to their lanes, not failed here.
 * SHOT env = before / after: the Lakeside ferry and piers (W23 bakes them: 9 calls → 4) for docs/shots.
 */
const VP = { width: 956, height: 440 };
const SPOTS = ['camp', 'village', 'lake'] as const;
const TIERS = ['low', 'medium', 'high'] as const;
const SHOT = process.env.SHOT ?? 'after';

test('W23 draw-call budget: every spot ≤ 150 calls, WORLD within its share', async () => {
  test.setTimeout(600_000);
  const out: Record<string, any> = {};
  const fails: string[] = [];
  for (const world of [1, 2] as const) {
    const { browser, page } = await launch(VP, world === 2 ? '?world=2&gpu' : '?gpu');
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.timeOfDay = 0.42;
      tf.state.weather = 'clear';
    });
    for (const tier of TIERS) {
      await page.evaluate((q) => (window as any).__tf.command({ type: 'setQuality', q }), tier);
      for (const spot of SPOTS) {
        await page.evaluate((spot) => {
          const tf = (window as any).__tf;
          if (spot === 'camp') tf.goCamp();
          else if (spot === 'lake') tf.goLake();
          else tf.goVillageCenter(tf.state.villages[0].id);
        }, spot);
        await page.waitForTimeout(2500);
        const c = await drawCensus(page);
        const key = `v${world}/${tier}/${spot}`;
        const by = callsByOwner(c.groups);
        const over = overBudget(by);
        out[key] = { ...c, byOwner: by, over };
        console.log('W23', key, 'total', c.total, '(shadow', c.shadow + ')', 'owners', JSON.stringify(by), over.length ? 'OVER ' + over.map((o) => `${o.owner} ${o.calls}/${o.budget}`).join(', ') : '');
        if (c.total !== c.info) fails.push(`${key}: census ${c.total} ≠ renderer ${c.info}`);
        if (c.total > FRAME_BUDGET) fails.push(`${key}: ${c.total} calls > ${FRAME_BUDGET} | ${censusLines(c, 8).join(' | ')}`);
        if (by.world > DRAW_BUDGET.world.calls) fails.push(`${key}: WORLD ${by.world} > ${DRAW_BUDGET.world.calls}`);
      }
    }
    if (world === 1) {
      // the Lakeside ferry and its piers, from the shore (placed twice so the camera has settled on the same view)
      await page.evaluate(() => {
        const s = document.createElement('style');
        s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, #tf-horse-aa, #tfQaBtn { visibility: hidden !important; }';
        document.head.appendChild(s);
        (window as any).__tf.command({ type: 'setQuality', q: 'high' });
      });
      for (let k = 0; k < 3; k++) {
        await page.evaluate(() => {
          const tf = (window as any).__tf;
          const b = (tf.state.boats ?? []).find((x: any) => x.piers?.length) ?? tf.state.boats?.[0];
          const q = b.piers[0];
          const p = tf.state.player.position;
          const dx = q.moor.x - q.shore.x, dz = q.moor.z - q.shore.z, L = Math.hypot(dx, dz) || 1;
          p.x = q.shore.x - (dx / L) * 10 + (dz / L) * 14; p.z = q.shore.z - (dz / L) * 10 - (dx / L) * 14; p.y = tf.heightAt(p.x, p.z) + 0.1;
          tf.command({ type: 'look', yaw: Math.atan2(q.moor.x - p.x, q.moor.z - p.z), pitch: -0.32 });
        });
        await page.waitForTimeout(1200);
      }
      await page.screenshot({ path: `docs/shots/world-w23-piers-${SHOT}-956x440.png` });
    }
    await browser.close();
  }
  if (SHOT === 'after') {
    mkdirSync('docs/world', { recursive: true });
    writeFileSync('docs/world/draw-census.json', JSON.stringify(out, null, 1) + '\n');
  }
  expect(fails, fails.join('\n')).toEqual([]);
});
