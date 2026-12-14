/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W6a in the real game: riding your horse onto the Lakeside pier while the ferry waits, the chip reads
 * "⛴ Ferry + horse · 2 coins"; the tap buys the ticket and you cross in the saddle, the horse carried on the ferry, never
 * swimming; at the other pier you ride off still mounted. Time is driven by ticks. 956x440 emulated touch (not an
 * iPhone). Shot (mid-crossing): docs/shots/world-w6a-ferry-horse-956x440.png.
 */
test('ferry with your horse: ride aboard, cross in the saddle, ride off', async () => {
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
    const p = st.player.position;
    p.x = A.shore.x + (A.moor.x - A.shore.x) * 0.6;
    p.z = A.shore.z + (A.moor.z - A.shore.z) * 0.6;
    p.y = tf.heightAt(p.x, p.z) + 1;
    st.player.yaw = A.yaw;
    const h = st.horses.find((q: any) => q.tamed);
    h.summoned = true;
    h.x = p.x; h.z = p.z; h.mounted = true;
    st.player.mounted = true;
    st.coins = Math.max(5, st.coins ?? 0);
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { coins: st.coins, id: h.id };
  });
  expect(r).not.toBeNull();
  const chip = page.locator('#tf-boat-chips [data-boat="ferry"]');
  await expect(chip).toContainText(/Ferry \+ horse · 2|Паром с лошадью · 2/);
  await chip.tap();
  await expect.poll(() => page.evaluate(() => ((window as any).__tf.state.boats.find((b: any) => b.id === 'ferry-lakeside').horses ?? []).length)).toBe(1);
  // into the crossing for the shot
  const mid = await page.evaluate(async (id: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    for (let k = 0; k < 4000 && !(f.riders.includes(st.activeId) && Math.hypot(f.x - f.piers[0].moor.x, f.z - f.piers[0].moor.z) > 25); k++) tf.tick(0.1);
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    if (st.companions?.jacqueline) st.companions.jacqueline.present = false;
    await new Promise((res) => setTimeout(res, 400));
    const h = st.horses.find((q: any) => q.id === id);
    return { onFerry: Math.hypot(h.x - f.x, h.z - f.z) < 4, mounted: st.player.mounted, swimming: !!st.player.swimming };
  }, r!.id);
  expect(mid).toEqual({ onFerry: true, mounted: true, swimming: false });
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(4000); // let the ticket toast fade
  await page.screenshot({ path: 'docs/shots/world-w6a-ferry-horse-956x440.png' });
  const end = await page.evaluate(async (id: string) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const f = st.boats.find((b: any) => b.id === 'ferry-lakeside');
    let dry = true;
    for (let k = 0; k < 6000 && f.riders.includes(st.activeId); k++) {
      tf.tick(0.1);
      if (st.player.swimming) dry = false;
    }
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    const p = st.player.position;
    const B = f.piers[1];
    const h = st.horses.find((q: any) => q.id === id);
    return { dry, mounted: st.player.mounted, dB: Math.hypot(p.x - B.shore.x, p.z - B.shore.z), withHorse: Math.hypot(h.x - p.x, h.z - p.z) < 2, coins: st.coins };
  }, r!.id);
  expect(end.dry).toBe(true);
  expect(end.mounted).toBe(true);
  expect(end.dB).toBeLessThan(3);
  expect(end.withHorse).toBe(true);
  expect(end.coins).toBe(r!.coins - 2);
  await browser.close();
});
