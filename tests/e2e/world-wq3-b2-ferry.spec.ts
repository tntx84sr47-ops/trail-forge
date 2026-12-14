/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 B2 in the real game: the Lakeside dock and the camp landing are drawn (plank decks on posts), the village
 * ferry shuttles between them; on a pier the chip says "Ferry in N s" until the ferry waits there, then "Ferry · 1 coin";
 * the tap buys the ticket (a coin to Lakeside) and the ferryman rows you across dry; at the other pier you step ashore.
 * Time is driven by ticks. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-b2-ferry-956x440.png.
 */
test('ferry: wait at the dock, buy a ticket, ride across, step ashore', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const f = tf.state.boats?.find((b: any) => b.id === 'ferry-lakeside');
    if (!f?.piers) return null;
    const A = f.piers[0];
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    // stand on the Lakeside pier, a few metres in from the moor point
    const t = 0.75;
    p.x = A.shore.x + (A.moor.x - A.shore.x) * t;
    p.z = A.shore.z + (A.moor.z - A.shore.z) * t;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = A.yaw + Math.PI;
    tf.state.coins = Math.max(3, tf.state.coins ?? 0);
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { piers: f.piers.length, coins: tf.state.coins };
  });
  expect(r).not.toBeNull();
  expect(r!.piers).toBe(2);
  const chip = page.locator('#tf-boat-chips [data-boat="ferry"]');
  await expect(chip).toBeVisible();
  expect(await page.evaluate(() => (window as any).__tfBoats.piers)).toBe(2);
  // let the timetable run until the ferry waits at this pier (keep the player on the pier)
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const f = tf.state.boats.find((b: any) => b.id === 'ferry-lakeside');
    const A = f.piers[0];
    for (let k = 0; k < 4000 && Math.hypot(f.x - (A.berth ?? A.moor).x, f.z - (A.berth ?? A.moor).z) > 0.5; k++) tf.tick(0.1); // W82: waits at its berth
    for (let k = 0; k < 20; k++) tf.tick(0.1); // a little into the wait so the shot shows it docked
  });
  await expect(chip).toContainText(/Ferry ·|Паром ·/);
  if ((await page.evaluate(() => (window as any).__tf.state.quests?.scenes?.length)) || 0) {
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    });
  }
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
  });
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/world-wq3-b2-ferry-956x440.png' });
  await chip.tap();
  const ride = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    await new Promise((res) => setTimeout(res, 300));
    const f = tf.state.boats.find((b: any) => b.id === 'ferry-lakeside');
    const coins = tf.state.coins;
    const boarded = (f.riders ?? []).includes(tf.state.activeId);
    let dry = true;
    let k = 0;
    for (; k < 6000 && (f.riders ?? []).includes(tf.state.activeId); k++) {
      tf.tick(0.1);
      if (tf.state.player.swimming) dry = false;
    }
    const p = tf.state.player.position;
    const B = f.piers[1];
    return { boarded, coins, dry, steps: k, dB: Math.hypot(p.x - B.shore.x, p.z - B.shore.z) };
  });
  expect(ride.boarded).toBe(true);
  expect(ride.coins).toBe(r!.coins - 1);
  expect(ride.dry).toBe(true);
  expect(ride.dB).toBeLessThan(3);
  await browser.close();
});
