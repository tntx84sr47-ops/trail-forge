import { test, expect, chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { SWIFT, APP } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * WORLD M1c: `?golden=1&cp=…&preset=…` boots the Golden Scene in the web game:
 *  - world v2, seed 42;
 *  - Lakeside and its stable loaded from godot/data/golden-v2-s42.json (exact positions, no regrow);
 *  - the preset pinned, the hero at the checkpoint;
 *  - no bench overlay, and the player's last-played world untouched (no restore, no autosave).
 */
const G = JSON.parse(readFileSync('godot/data/golden-v2-s42.json', 'utf8'));

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const ctx = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  // the family's real choice: last played world v1
  await ctx.addInitScript(() => {
    if (!sessionStorage.getItem('m1c')) {
      localStorage.setItem('tf.worldV.last', '1');
      sessionStorage.setItem('m1c', '1');
    }
  });
  const page = await ctx.newPage();
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => (window as any).__tfGolden?.ready || (window as any).__tfGolden?.error, null, { timeout: 90_000, polling: 500 });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    if (tf?.state?.story) tf.state.story.card = null;
  });
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-], .toast, #toast { display: none !important }' });
  return { browser, page };
}

test('golden mode: exported Lakeside + stable, preset pinned, family save untouched', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await open('?golden=1&cp=market&preset=night&back=-26&turn=1');
  const st = await page.evaluate(() => (window as any).__tfGolden);
  expect(st.error).toBeUndefined();
  expect(st).toMatchObject({ ready: true, cp: 'market', preset: 'night', stable: true });
  await page.waitForTimeout(3000);
  const s = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((q: any) => q.id === 'lakeside');
    return {
      worldV: tf.state.worldV,
      seed: tf.state.seed,
      tod: tf.state.timeOfDay,
      weather: tf.state.weather,
      golden: v.buildings.filter((b: any) => b.id.startsWith('golden')).map((b: any) => [b.type, b.x, b.z]),
      pos: [tf.state.player.position.x, tf.state.player.position.z],
      stablesDrawn: (window as any).__tfStables?.stables ?? 0,
      benchOverlay: !!document.getElementById('benchOut'),
      last: localStorage.getItem('tf.worldV.last'),
    };
  });
  expect(s.worldV).toBe(2);
  expect(s.seed).toBe(42);
  expect(s.tod).toBe(G.contract.presets.night.timeOfDay);
  expect(s.weather).toBe('clear');
  expect(s.golden).toEqual(G.village.buildings.map((b: any) => [b.type, b.x, b.z]));
  const cp = G.checkpoints.find((c: any) => c.id === 'market');
  expect(Math.hypot(s.pos[0] - (cp.x - Math.sin(cp.heading) * -26), s.pos[1] - (cp.z - Math.cos(cp.heading) * -26))).toBeLessThan(3);
  expect(s.stablesDrawn).toBeGreaterThanOrEqual(1);
  expect(s.benchOverlay).toBe(false);
  expect(s.last).toBe('1');
  await page.screenshot({ path: 'docs/shots/world-m1c-golden-market-night-956x440.png' });
  await browser.close();

  const day = await open('?golden=1&cp=market&preset=day&back=-26&turn=1');
  await day.page.waitForTimeout(3000);
  await day.page.screenshot({ path: 'docs/shots/world-m1c-golden-market-day-956x440.png' });
  await day.browser.close();
});
