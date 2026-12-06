/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H4b in the real game: in the stable panel you set a stud fee for your adult stallion (+/−) and offer it at
 * stud, then stop; another member's stallion offered at stud in the same stable shows its fee, and the Foal section
 * pairs your mare with it — Breed shows the fee, and breeding pays it and starts the foal. (A local game has one player,
 * so the other member's offer is set up in the state; the two-member money move itself is covered by
 * tests/world-horse-stud.test.ts on the real room server.) Your own stallion here is the mare's father, so the panel
 * picks the stud. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h4b-horse-stud-956x440.png.
 */
test('stable panel: offer your stallion at stud, breed your mare with another member\'s', async () => {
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
    const [mare, myStallion, stud] = tf.state.horses.filter((h: any) => !h.tamed).slice(0, 3);
    const spec: [any, string, string][] = [[mare, 'mare', me], [myStallion, 'stallion', me], [stud, 'stallion', 'mom']];
    spec.forEach(([h, sex, owner], i) => {
      h.tamed = true;
      const id = tf.state.horseLife.ids[h.id];
      Object.assign(id, { sex, owner, herd: null, born: -60, stable: s.id, sire: undefined, dam: undefined });
      id.care = { water: 100, groom: 100, rest: 100 };
      h.hunger = h.maxHunger ?? 100;
      const across = (i - (s.cap - 1) / 2) * (9 / s.cap);
      h.x = s.x + rr.x * across + f.x * (-6.5 / 2 + 1.7);
      h.z = s.z + rr.z * across + f.z * (-6.5 / 2 + 1.7);
    });
    tf.state.horseLife.ids[mare.id].sire = myStallion.id; // own pair is related, so the stud is picked
    (tf.state.horseLife.studs ??= []).push({ horse: stud.id, owner: 'mom', fee: 30 });
    const gate = { x: s.x + f.x * (6.5 / 2 + 1.2), z: s.z + f.z * (6.5 / 2 + 1.2) };
    const p = tf.state.player.position;
    p.x = gate.x; p.z = gate.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.mounted = false;
    tf.state.coins = 50;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { mare: mare.id, mine: myStallion.id, stud: stud.id };
  });
  await page.locator('#tf-stable-chip').tap();
  const sheet = page.locator('#tf-stable');
  const mineRow = sheet.locator(`[data-horse="${r.mine}"]`);
  await mineRow.locator('[data-st="s+"]').tap();
  await expect(mineRow.locator('[data-studask]')).toHaveText('40');
  await mineRow.locator('[data-st="stud"]').tap();
  await expect(mineRow.locator('[data-stud="on"]')).toContainText('40');
  await expect(sheet.locator(`[data-horse="${r.stud}"] [data-stud="offer"]`)).toContainText('30');
  const breedRow = sheet.locator('[data-breed]');
  const breedBtn = breedRow.locator('[data-st="breed"]');
  await expect(breedBtn).toHaveAttribute('data-sire', r.stud);
  await expect(breedBtn).toContainText('30');
  await expect(breedBtn).toBeEnabled();
  await breedRow.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/world-wq3-h4b-horse-stud-956x440.png' });
  await breedBtn.tap();
  const after = await page.evaluate((r: any) => {
    const tf = (window as any).__tf;
    const p = (tf.state.horseLife.preg ?? []).find((q: any) => q.mare === r.mare);
    return { coins: tf.state.coins, sire: p?.sire, studOwner: tf.state.horseLife.ids[r.stud].owner };
  }, r);
  expect(after.coins).toBe(20);
  expect(after.sire).toBe(r.stud);
  expect(after.studOwner).toBe('mom');
  await mineRow.locator('[data-st="unstud"]').tap();
  await expect(mineRow.locator('[data-st="stud"]')).toBeVisible();
  await browser.close();
});
