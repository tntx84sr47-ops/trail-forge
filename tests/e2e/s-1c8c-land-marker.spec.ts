/* S-1c8c657 — real client 956x440, Family: aiming the sling down at open ground puts a small amber ring on the ground
   where the stone will land (the end of the aim arc); it goes when the aim ends. Shot: docs/shots/land-marker-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-1c8c657: a ring where the sling stone lands', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.combat.mobs.length = 0;
    st.animals.length = 0;
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 });
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    tf.command({ type: 'hotbar', slot: 3 });
    tf.command({ type: 'look', yaw: 0.2, pitch: 0.25 });
    tf.command({ type: 'aim', on: true });
  });
  const look = () => page.evaluate(() => {
    const st = (window as any).__tf.state;
    const p = st.player.position;
    const m = (window as any).__tfB1.landMarker;
    const end = st.aimPath[st.aimPath.length - 1];
    return { on: m.on as boolean, d: Math.hypot(m.x - p.x, m.z - p.z), toEnd: end ? Math.hypot(m.x - end.x, m.z - end.z) : -1, aiming: st.player.aiming as boolean };
  });
  await expect.poll(async () => (await look()).on, { timeout: 20_000, intervals: [50] }).toBe(true);
  const r = await look();
  console.log('land', JSON.stringify(r));
  expect(r.d).toBeGreaterThan(2);
  expect(r.toEnd).toBeLessThan(0.5); // on the end of the arc
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/land-marker-956x440.png' });
  // S-b3df4bc: while the sling keeps spinning, the perfect window comes round and the ring turns warm white then
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.landMarker.perfectFrames as number), { timeout: 15_000, intervals: [30] }).toBeGreaterThan(0);
  console.log('perfect frames', await page.evaluate(() => (window as any).__tfB1.landMarker.perfectFrames));
  await page.evaluate(() => (window as any).__tf.command({ type: 'aim', on: false }));
  await expect.poll(async () => (await look()).on, { timeout: 10_000 }).toBe(false);
  await browser.close();
});
