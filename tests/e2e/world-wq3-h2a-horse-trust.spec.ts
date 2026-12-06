/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H2a in the real game: near a wild horse a card shows its name, temper and trust with the next calm step;
 * crouching nearby raises the trust shown on the card; hay from the hand is a big step; at full trust the horse is
 * yours. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h2a-horse-trust-956x440.png.
 */
test('wild horse: trust card, crouch, treat, won', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    tf.state.timeOfDay = 0.45;
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    const h = tf.state.horses.find((x: any) => !x.tamed);
    if (!h) return null;
    for (const q of tf.state.horses) if (q !== h && !q.tamed) { q.x += 400; q.z += 400; }
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const q of tf.state.horses) q.mounted = false;
    p.x = h.x + 4; p.z = h.z + 1.5; p.y = tf.heightAt(p.x, p.z) + 1;
    const yaw = Math.atan2(h.x - p.x, h.z - p.z);
    tf.command({ type: 'look', yaw, pitch: -0.15 });
    tf.state.player.yaw = yaw;
    return { id: h.id, hx: h.x, hz: h.z };
  });
  expect(r, 'a wild horse exists').toBeTruthy();
  const card = page.locator('#tf-horse-trust');
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText(/trust 0%|доверие 0%/);
  // crouch nearby for a few seconds (hold the horse in place: wild horses graze around)
  await page.locator('[data-k="crouch"], button:has-text("Crouch")').first().tap();
  await page.evaluate(async (r: any) => {
    const tf = (window as any).__tf;
    for (let k = 0; k < 40; k++) {
      const h = tf.state.horses.find((x: any) => x.id === r.id);
      h.x = r.hx; h.z = r.hz;
      await new Promise((res) => setTimeout(res, 100));
    }
  }, r);
  expect(await page.evaluate(() => (window as any).__tf.state.player.crouching), 'Crouch button latched').toBe(true);
  await expect(card).toContainText(/Wait|Жди|угости|offer/i);
  const mid = await page.evaluate((id: string) => (window as any).__tf.state.horseLife?.trust?.[id]?.v ?? 0, r!.id);
  expect(mid, 'crouching raised trust').toBeGreaterThan(3);
  await expect(card).not.toContainText(/trust 0%|доверие 0%/);
  await page.addStyleTag({ content: '#q1-scene, .story-card, #storyCard { visibility: hidden !important; }' });
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h2a-horse-trust-956x440.png' });
  // hay from the hand, then wait until it is won
  const won = await page.evaluate(async (r: any) => {
    const tf = (window as any).__tf;
    tf.state.inventory.push({ id: 'hay', qty: 2 });
    const p = tf.state.player.position;
    const h = tf.state.horses.find((x: any) => x.id === r.id);
    p.x = h.x + 2; p.z = h.z;
    tf.command({ type: 'action' });
    const afterTreat = tf.state.horseLife?.trust?.[r.id]?.v ?? 100;
    for (let k = 0; k < 900 && !h.tamed; k++) { h.x = r.hx; h.z = r.hz; tf.tick(0.1); }
    return { afterTreat, tamed: h.tamed, owner: tf.state.horseLife.ids[r.id].owner, me: tf.state.activeId };
  }, r);
  expect(won.afterTreat).toBeGreaterThan(mid + 20);
  expect(won.tamed).toBe(true);
  expect(won.owner).toBe(won.me);
  await expect(card).toBeHidden({ timeout: 5000 });
  await browser.close();
});
