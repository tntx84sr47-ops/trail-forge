/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H5b in the real game: you arrive at a stable with three horses on your rope; the stable panel offers
 * "Lead all in (3) · 15 coins" next to "Lead in"; one tap puts all three into free stalls (one fee each) and the rope is
 * empty. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h5b-lead-all-in-956x440.png.
 */
test('stable panel: lead the whole string in with one tap', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const s = tf.state.horseLife.stables.find((q: any) => q.villageId === 'meadow');
    const f = { x: Math.sin(s.yaw), z: Math.cos(s.yaw) };
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x + f.x * 2; p.z = gate.z + f.z * 2; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    // the stable empty; every other tamed horse far away
    for (const h of tf.state.horses) if (h.tamed) { h.x += 400; h.follow = 'stay'; tf.state.horseLife.ids[h.id].stable = null; }
    const me = tf.state.activeId;
    const pick = tf.state.horses.filter((h: any) => !h.tamed).slice(0, 3);
    pick.forEach((h: any, i: number) => {
      h.tamed = true;
      h.follow = 'stay';
      Object.assign(tf.state.horseLife.ids[h.id], { owner: me, herd: null, born: -60, stable: null });
      h.x = p.x + f.x * (2 + i * 1.5) + 1;
      h.z = p.z + f.z * (2 + i * 1.5);
    });
    for (const h of pick) tf.command({ type: 'horseLead', horse: h.id, on: true });
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.coins = 40;
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    return { ids: pick.map((h: any) => h.id), rope: tf.state.horseLife.lead[me].length, cap: s.cap };
  });
  expect(r.rope).toBe(3);
  await page.locator('#tf-stable-chip').tap();
  const all = page.locator('#tf-stable [data-st="inall"]');
  await expect(all).toContainText('(3)');
  await expect(all).toContainText('15');
  await expect(all).toBeEnabled();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h5b-lead-all-in-956x440.png' });
  await all.tap();
  const after = await page.evaluate((r: any) => {
    const tf = (window as any).__tf;
    tf.tick(0.1);
    return {
      stabled: r.ids.filter((id: string) => tf.state.horseLife.ids[id].stable).length,
      coins: tf.state.coins,
      rope: tf.state.horseLife.lead?.[tf.state.activeId] ?? [],
    };
  }, r);
  expect(after.stabled).toBe(3);
  expect(after.coins).toBe(25);
  expect(after.rope).toEqual([]);
  await expect(page.locator('#tf-stable [data-horse]')).toHaveCount(3);
  await browser.close();
});
