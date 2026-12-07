/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H5a in the real game: next to your horses a "Lead" chip ties the nearest one to your rope (up to 3); walking
 * away, they follow in a line, a rope drawn from your hand to the first and from each horse to the next; "Untie" lets
 * them all wait where they are. The hero walks by state moves + ticks (as in the other WORLD specs); the hero turns
 * side-on to the string for the shot. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h5a-horse-lead-956x440.png.
 */
test('rope: tie three horses, they follow in a line, untie', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    const me = tf.state.activeId;
    // three own horses around the hero, every other tamed horse sent far away
    const pick = tf.state.horses.filter((h: any) => !h.tamed).slice(0, 3);
    for (const h of tf.state.horses) if (h.tamed) { h.x += 400; h.follow = 'stay'; }
    pick.forEach((h: any, i: number) => {
      h.tamed = true;
      h.follow = 'stay';
      Object.assign(tf.state.horseLife.ids[h.id], { owner: me, herd: null, born: -60, stable: null });
      h.x = p.x + 1.5 + i * 0.7;
      h.z = p.z + 1;
      h.y = tf.heightAt(h.x, h.z);
    });
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { ids: pick.map((h: any) => h.id) };
  });
  const chips = page.locator('#tf-lead-chips');
  for (let i = 1; i <= 3; i++) {
    await expect(chips.locator('[data-lead="on"]')).toContainText(`${i}/3`);
    await chips.locator('[data-lead="on"]').tap();
  }
  await expect(chips.locator('[data-lead="off"]')).toContainText('3');
  await expect(chips.locator('[data-lead="on"]')).toHaveCount(0); // rope full
  // walk 30 m away, then turn round to face the string
  const after = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    const yaw = tf.state.player.yaw;
    for (let k = 0; k < 60; k++) {
      p.x += Math.sin(yaw) * 0.5;
      p.z += Math.cos(yaw) * 0.5;
      p.y = tf.heightAt(p.x, p.z) + 1;
      tf.tick(0.1);
    }
    for (let k = 0; k < 20; k++) tf.tick(0.1);
    tf.state.player.yaw = yaw + Math.PI * 0.62; // side-on: the string runs across the view
    tf.state.dialog = null;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    await new Promise((res) => setTimeout(res, 400));
    const rope = tf.state.horseLife.lead[tf.state.activeId];
    const hs = rope.map((id: string) => tf.state.horses.find((h: any) => h.id === id));
    const d = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
    return { gaps: [d(hs[0], p), d(hs[1], hs[0]), d(hs[2], hs[1])], segments: (window as any).__tfRopes.segments };
  });
  for (const g of after.gaps) expect(g).toBeLessThan(3.6);
  expect(after.segments).toBe(3);
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  if (await skip.isVisible().catch(() => false)) await skip.tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/world-wq3-h5a-horse-lead-956x440.png' });
  await chips.locator('[data-lead="off"]').tap();
  const end = await page.evaluate(() => {
    const tf = (window as any).__tf;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { rope: tf.state.horseLife.lead?.[tf.state.activeId] ?? [], segments: (window as any).__tfRopes.segments };
  });
  expect(end.rope).toEqual([]);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => (window as any).__tfRopes.segments)).toBe(0);
  await browser.close();
});
