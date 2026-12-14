/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W86 (S-40a6759) in the real game: on the Lakeside pier while the ferry waits, the chip reads "⛴ Ferry · 1 coin";
 * in the last 5 s before it casts off it calls "⛴ All aboard! Ferry · 1 coin" (RU «Отплываем!») and pulses. Time is the
 * timetable clock (simTime). 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w86-ferry-call-956x440.png.
 */
test('ferry chip calls «All aboard!» in the last seconds before it casts off', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const cycle = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const f = tf.state.boats?.find((b: any) => b.id === 'ferry-lakeside');
    if (!f?.piers) return null;
    const [A, B] = f.piers;
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    p.x = A.shore.x + (A.moor.x - A.shore.x) * 0.75;
    p.z = A.shore.z + (A.moor.z - A.shore.z) * 0.75;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = A.yaw + Math.PI;
    tf.state.coins = Math.max(3, tf.state.coins ?? 0);
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    const cross = Math.hypot(B.moor.x - A.moor.x, B.moor.z - A.moor.z) / 3.5;
    return 2 * (25 + cross);
  });
  expect(cycle).not.toBeNull();
  const chip = page.locator('#tf-boat-chips [data-boat="ferry"]');
  // hold the clock `left` seconds before the ferry leaves Lakeside (it waits there from t = 0 of each cycle for 25 s)
  const hold = (left: number) => page.evaluate(({ cycle, left }) => {
    const tf = (window as any).__tf;
    clearInterval((window as any).__hold);
    const at = () => { tf.state.simTime = Math.floor(tf.state.simTime / cycle) * cycle + 25 - left; };
    at();
    (window as any).__hold = setInterval(at, 100);
  }, { cycle: cycle!, left });
  await hold(20);
  await expect(chip).toContainText(/Ferry ·|Паром ·/);
  await expect(chip).not.toHaveAttribute('data-call', '1');
  await expect(chip).not.toContainText(/All aboard|Отплываем/);
  await hold(3);
  await expect(chip).toHaveAttribute('data-call', '1');
  await expect(chip).toContainText(/All aboard! Ferry · 1 coin|Отплываем! Паром · 1 монета/);
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.first().isVisible().catch(() => false)); k++) {
    await skip.first().click().catch(() => {});
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/world-w86-ferry-call-956x440.png' });
  // the call still boards: a real touch on the pulsing chip buys the ticket (Playwright's locator tap waits for a still element)
  const bb = (await chip.boundingBox())!;
  await page.touchscreen.tap(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await expect.poll(() => page.evaluate(() => {
    const tf = (window as any).__tf;
    return (tf.state.boats.find((b: any) => b.id === 'ferry-lakeside').riders ?? []).includes(tf.state.activeId);
  })).toBe(true);
  await browser.close();
});
