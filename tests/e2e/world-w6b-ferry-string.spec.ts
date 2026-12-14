/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W6b in the real game: on foot with two of your horses on the rope, at the Lakeside pier while the ferry waits the
 * chip reads "⛴ Ferry + 2 horses · 3 coins"; after the tap the horses stand on the ferry's fore deck all the way across
 * (they used to wade after you into the lake and slip the rope), and at the other pier they step ashore still on your
 * rope. Time is driven by ticks. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w6b-ferry-string-956x440.png.
 */
test('ferry with your led string: the horses ride on the deck and stay on the rope', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const st = tf.state;
    const f = st.boats?.find((b: any) => b.id === 'ferry-lakeside');
    if (!f?.piers) return null;
    const A = f.piers[0];
    for (let k = 0; k < 4000 && Math.hypot(f.x - (A.berth ?? A.moor).x, f.z - (A.berth ?? A.moor).z) > 0.5; k++) tf.tick(0.1); // W82: waits at its berth
    tf.tick(0.1);
    st.player.mounted = false;
    for (const h of st.horses) { h.mounted = false; if (h.tamed) { h.x += 400; h.follow = 'stay'; } }
    const p = st.player.position;
    p.x = A.shore.x + (A.moor.x - A.shore.x) * 0.3;
    p.z = A.shore.z + (A.moor.z - A.shore.z) * 0.3;
    p.y = tf.heightAt(p.x, p.z) + 1;
    st.player.yaw = A.yaw + Math.PI; // toward the water
    const two = st.horses.filter((q: any) => !q.tamed).slice(0, 2);
    two.forEach((h: any, i: number) => {
      h.tamed = true;
      h.summoned = true;
      h.follow = 'stay';
      Object.assign(st.horseLife.ids[h.id], { owner: st.activeId, herd: null, born: -60, stable: null });
      h.x = p.x - Math.sin(A.yaw + Math.PI) * (2 + i * 2);
      h.z = p.z - Math.cos(A.yaw + Math.PI) * (2 + i * 2);
      h.y = tf.heightAt(h.x, h.z);
      tf.command({ type: 'horseLead', horse: h.id, on: true });
    });
    st.coins = Math.max(6, st.coins ?? 0);
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { coins: st.coins, ids: two.map((h: any) => h.id), rope: (st.horseLife.lead?.[st.activeId] ?? []).length };
  });
  expect(r).not.toBeNull();
  expect(r!.rope).toBe(2);
  const chip = page.locator('#tf-boat-chips [data-boat="ferry"]');
  await expect(chip).toContainText(/Ferry \+ 2 horses · 3 coins|Паром с лошадьми \(2\) · 3 монеты/);
  await chip.tap();
  await expect.poll(() => page.evaluate(() => Object.keys((window as any).__tf.state.boats.find((b: any) => b.id === 'ferry-lakeside').led ?? {}).length)).toBe(1);
  const mid = await page.evaluate(async (ids: string[]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    for (let k = 0; k < 4000 && !(f.riders.includes(st.activeId) && Math.hypot(f.x - f.piers[0].moor.x, f.z - f.piers[0].moor.z) > 25); k++) tf.tick(0.1);
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    if (st.companions?.jacqueline) st.companions.jacqueline.present = false;
    await new Promise((res) => setTimeout(res, 300));
    const hs = ids.map((id) => st.horses.find((q: any) => q.id === id));
    return { onDeck: hs.every((h: any) => Math.hypot(h.x - f.x, h.z - f.z) < 5 && Math.abs(h.y - (f.y + 0.35)) < 0.01), rope: (st.horseLife.lead?.[st.activeId] ?? []).length };
  }, r!.ids);
  expect(mid).toEqual({ onDeck: true, rope: 2 });
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(4000); // let the ticket toast fade
  await page.screenshot({ path: 'docs/shots/world-w6b-ferry-string-956x440.png' });
  const end = await page.evaluate(async (ids: string[]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    for (let k = 0; k < 6000 && f.riders.includes(st.activeId); k++) tf.tick(0.1);
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    const B = f.piers[1];
    const hs = ids.map((id) => st.horses.find((q: any) => q.id === id));
    return { rope: st.horseLife.lead?.[st.activeId] ?? [], ashore: hs.every((h: any) => Math.hypot(h.x - B.shore.x, h.z - B.shore.z) < 12 && tf.heightAt(h.x, h.z) > f.y), coins: st.coins };
  }, r!.ids);
  expect(end.rope).toEqual(r!.ids);
  expect(end.ashore).toBe(true);
  expect(end.coins).toBe(r!.coins - 3);
  await browser.close();
});
