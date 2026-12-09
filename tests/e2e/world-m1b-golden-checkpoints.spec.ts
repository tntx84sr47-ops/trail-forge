import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * WORLD M1b: the Golden Scene checkpoints in the web game (the reference the native scene will be matched against
 * after WD-4). The default v2 world (seed 42) is grown GOLDEN.growDays by the same village sim. The browser's Lakeside
 * must then reach the same tier with the same required buildings (market, workshop, hall) and the same seeded
 * landmarks as the committed export godot/data/golden-v2-s42.json. Exact positions of grown buildings are NOT equal:
 * the live game has already ticked the village sim (its rng) before the fast-forward. Matched native/web captures must
 * therefore load the export, not regrow it. Shots are taken from each checkpoint under the fixed presets (day x3, night
 * camp, rain river); the market shot stands at the web's own market.
 * The stable is in the export only: the live web world builds stables at Meadow and Ridge, so none shows here.
 */
const G = JSON.parse(readFileSync('godot/data/golden-v2-s42.json', 'utf8'));

test('golden scene: the web world grows Lakeside to the same tier and buildings, shots from the three checkpoints', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.waitForTimeout(2500);
  const lake = await page.evaluate((days) => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.fastForward(days);
    const v = tf.state.villages.find((q: any) => q.id === 'lakeside');
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return { seed: tf.state.seed, worldV: tf.state.worldV, tier: v.tier, buildings: v.buildings.filter((b: any) => b.stage === 'done').map((b: any) => [b.type, r2(b.x), r2(b.z)]) };
  }, G.contract.growDays);
  expect(lake.seed).toBe(G.contract.seed);
  expect(lake.worldV).toBe(G.contract.worldV);
  expect(lake.tier).toBe(G.village.tier);
  const types = lake.buildings.map((b: any) => b[0]);
  for (const t of G.contract.need) expect(types).toContain(t);
  const landmarks = (bs: any[]) => bs.filter((b) => b[0] === 'hearth');
  expect(landmarks(lake.buildings)).toEqual(landmarks(G.village.buildings.map((b: any) => [b.type, b.x, b.z])));
  const webMarket = lake.buildings.find((b: any) => b[0] === 'market');
  const mk = G.checkpoints.find((c: any) => c.id === 'market');
  mk.x = webMarket[1];
  mk.z = webMarket[2];
  mk.heading = Math.atan2(G.stable.x - mk.x, G.stable.z - mk.z);
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-], .toast, #toast { display: none !important }' });

  const shot = async (cpId: string, preset: 'day' | 'night' | 'rain', back: number) => {
    const cp = G.checkpoints.find((c: any) => c.id === cpId);
    const p = G.contract.presets[preset];
    await page.evaluate(
      ({ cp, p, back }) => {
        const tf = (window as any).__tf;
        tf.state.timeOfDay = p.timeOfDay;
        tf.state.weather = p.weather;
        // stand `back` metres behind the checkpoint, facing its heading (forward = (sin yaw, cos yaw))
        const x = cp.x - Math.sin(cp.heading) * back;
        const z = cp.z - Math.cos(cp.heading) * back;
        Object.assign(tf.state.player.position, { x, y: tf.game.heightAt(x, z) + 1, z });
        tf.state.player.velocity && Object.assign(tf.state.player.velocity, { x: 0, y: 0, z: 0 });
        tf.command({ type: 'look', yaw: cp.heading, pitch: -0.05 });
        for (let i = 0; i < 6; i++) tf.tick(0.05);
      },
      { cp, p, back },
    );
    await page.waitForTimeout(2500);
    const at = await page.evaluate(() => {
      const s = (window as any).__tf.state;
      return { x: s.player.position.x, z: s.player.position.z, tod: s.timeOfDay, weather: s.weather };
    });
    expect(Math.hypot(at.x - (cp.x - Math.sin(cp.heading) * back), at.z - (cp.z - Math.cos(cp.heading) * back))).toBeLessThan(3);
    expect(at.weather).toBe(p.weather);
    await page.screenshot({ path: `docs/shots/world-m1b-golden-${cpId}-${preset}-956x440.png` });
  };
  await shot('camp', 'day', -10);
  await shot('river', 'day', 6);
  await shot('market', 'day', 10);
  await shot('camp', 'night', -10);
  await shot('river', 'rain', 6);
  await browser.close();
});
