/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H4a in the real game: in the stable panel you set a price for your horse (+/−) and put it up for sale, then
 * withdraw it; a horse another member listed in the same stable shows its price and a Buy button, and buying it makes
 * it yours and moves the coins. (A local game has one player, so the other member's listing is set up in the state; the
 * two-member money move itself is covered by tests/world-horse-market.test.ts on the real room server.)
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h4a-horse-market-956x440.png.
 */
test('stable panel: sell your horse, buy another member\'s', async () => {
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
    const rr = { x: f.z, z: -f.x };
    const me = tf.state.activeId;
    const [mine, theirs] = tf.state.horses.filter((h: any) => !h.tamed).slice(0, 2);
    [mine, theirs].forEach((h: any, i: number) => {
      h.tamed = true;
      Object.assign(tf.state.horseLife.ids[h.id], { owner: i === 0 ? me : 'mom', herd: null, born: -60, stable: s.id });
      const across = (i - (s.cap - 1) / 2) * (9 / s.cap);
      h.x = s.x + rr.x * across + f.x * (-6.5 / 2 + 1.7);
      h.z = s.z + rr.z * across + f.z * (-6.5 / 2 + 1.7);
    });
    (tf.state.horseLife.market ??= []).push({ horse: theirs.id, seller: 'mom', price: 30, stable: s.id, at: tf.state.simTime });
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    tf.state.coins = 50;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { mine: mine.id, theirs: theirs.id };
  });
  await page.locator('#tf-stable-chip').tap();
  const sheet = page.locator('#tf-stable');
  const mineRow = sheet.locator(`[data-horse="${r.mine}"]`);
  await mineRow.locator('[data-st="p+"]').tap();
  await mineRow.locator('[data-st="p+"]').tap();
  await expect(mineRow.locator(`[data-ask]`)).toHaveText('60');
  await mineRow.locator('[data-st="list"]').tap();
  await expect(mineRow.locator('[data-sale="listed"]')).toContainText('60');
  const theirsRow = sheet.locator(`[data-horse="${r.theirs}"]`);
  await expect(theirsRow.locator('[data-sale="offer"]')).toContainText('30');
  await theirsRow.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h4a-horse-market-956x440.png' });
  await theirsRow.locator('[data-st="buy"]').tap();
  const after = await page.evaluate((r: any) => {
    const tf = (window as any).__tf;
    return { owner: tf.state.horseLife.ids[r.theirs].owner, me: tf.state.activeId, coins: tf.state.coins, listed: (tf.state.horseLife.market ?? []).map((l: any) => l.horse) };
  }, r);
  expect(after.owner).toBe(after.me);
  expect(after.coins).toBe(20);
  expect(after.listed).toEqual([r.mine]);
  await expect(theirsRow.locator('[data-st="out"]')).toBeVisible();
  await mineRow.locator('[data-st="unlist"]').tap();
  await expect(mineRow.locator('[data-st="list"]')).toBeVisible();
  await browser.close();
});
