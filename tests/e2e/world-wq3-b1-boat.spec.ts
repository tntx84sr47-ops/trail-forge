/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 B1 in the real game: at the lake shore with 8 planks a "Build a boat" chip appears; the boat floats on the
 * water; "Row" seats you on the oars; rowing (move input, driven here by commands + ticks) takes the boat out over the
 * lake while you stay dry and seated (the water level is computed as in shared/terrain.ts: __tf has no waterLevel); "Get out" near the shore puts you on the bank.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-b1-boat-956x440.png.
 */
test('boat: build at the shore, row out on the lake, get out', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const L = tf.state.lake;
    const wl = (tf.waterLevel ?? Math.min(tf.heightAt(tf.state.lake.x + 70, tf.state.lake.z) - 1.5, tf.heightAt(0, 0) - 2.5));
    let x = L.x;
    for (let rr = 0; rr < 500; rr += 0.5) {
      x = L.x + rr;
      if (tf.heightAt(x, L.z) > wl + 0.4) break;
    }
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    p.x = x; p.z = L.z; p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = -Math.PI / 2; // facing the lake
    tf.state.inventory.push({ id: 'plank', qty: 8 });
    for (let k = 0; k < 3; k++) tf.tick(0.1);
    return { shoreX: x };
  });
  const chips = page.locator('#tf-boat-chips');
  await chips.locator('[data-boat="build"]').tap();
  await expect(chips.locator('[data-boat="board"]')).toContainText(/Row|вёсла/);
  expect(await page.evaluate(() => (window as any).__tf.state.boats.filter((b: any) => !b.owner.startsWith('village:')).length)).toBe(1);
  await chips.locator('[data-boat="board"]').tap();
  await expect(chips.locator('[data-boat="leave"]')).toBeVisible();
  const out = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const b = tf.state.boats.find((q: any) => !q.owner.startsWith('village:'));
    const x0 = b.x;
    for (let k = 0; k < 40; k++) {
      tf.state.player.yaw = -Math.PI / 2;
      tf.command({ type: 'move', x: 0, z: 1 });
      tf.tick(0.1);
    }
    tf.state.player.yaw = -Math.PI * 0.8; // turn a little so the shore shows behind
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0; // the camp prologue lines would cover the boat
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    await new Promise((res) => setTimeout(res, 500));
    const p = tf.state.player.position;
    return { moved: x0 - b.x, swimming: tf.state.player.swimming, dy: p.y - (tf.waterLevel ?? Math.min(tf.heightAt(tf.state.lake.x + 70, tf.state.lake.z) - 1.5, tf.heightAt(0, 0) - 2.5)), d: Math.hypot(p.x - b.x, p.z - b.z) };
  });
  expect(out.moved).toBeGreaterThan(8);
  expect(out.swimming).toBe(false);
  expect(out.dy).toBeGreaterThan(0.2);
  expect(out.d).toBeLessThan(1);
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap(); // story lines queued at the camp
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/world-wq3-b1-boat-956x440.png' });
  // row back toward the shore, then get out on the bank
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    for (let k = 0; k < 80; k++) {
      tf.state.player.yaw = Math.PI / 2;
      tf.command({ type: 'move', x: 0, z: 1 });
      tf.tick(0.1);
    }
  });
  await chips.locator('[data-boat="leave"]').tap();
  const end = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.tick(0.1);
    const p = tf.state.player.position;
    return { inBoat: tf.state.boats.some((b: any) => (b.rower && b.rower !== 'npc') || b.passenger), dry: tf.heightAt(p.x, p.z) > (tf.waterLevel ?? Math.min(tf.heightAt(tf.state.lake.x + 70, tf.state.lake.z) - 1.5, tf.heightAt(0, 0) - 2.5)) };
  });
  expect(end).toEqual({ inBoat: false, dry: true });
  await browser.close();
});
