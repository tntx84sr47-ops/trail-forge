/* S-fbd6b06 — real client 956x440, Family: a straw target stands by the village; an arrow that reaches the bull scores
   +3 (toast), counts as bow practice, and the target rocks; S-391449a the arrows stay stuck; S-d15d60b five hits make a
   round («Round: N of 15»). Shots: docs/shots/straw-target-956x440.png, straw-target-arrows-956x440.png */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-fbd6b06: a village straw target takes an arrow and scores', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.story) st.story.card = null;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    st.familyMode = true;
    st.timeOfDay = 0.45;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.straw.targets as number), { timeout: 10_000 }).toBeGreaterThan(0);
  // stand 6 m in front of the first target, looking at its face
  const t = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const t = (window as any).__tfB1.straw.list[0];
    const px = t.x + Math.sin(t.yaw) * 6;
    const pz = t.z + Math.cos(t.yaw) * 6;
    st.player.position.x = px;
    st.player.position.z = pz;
    st.player.position.y = t.y + 1;
    tf.command({ type: 'look', yaw: t.yaw + Math.PI, pitch: 0.05 });
    return t;
  });
  await page.waitForTimeout(1200);
  await tap(cdp, { x: 478, y: 250 }); // a real touch unlocks the browser's audio (S-ce732b8 is heard, not only asked for)
  expect(await page.evaluate(() => (window as any).__tfB1.straw.visible as number)).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/straw-target-956x440.png' });
  const before = await page.evaluate(() => ({ rocks: (window as any).__tfB1.straw.rocks as number, toasts: document.querySelectorAll('.toast-item').length }));
  // an arrow flying straight at the bull through the real projectile loop
  await page.evaluate((t) => {
    const st = (window as any).__tf.state;
    const vx = -Math.sin(t.yaw) * 30;
    const vz = -Math.cos(t.yaw) * 30;
    st.projectiles.push({ id: 'qa-arrow', kind: 'dart', tool: 'bow', owner: st.activeId, x: t.x - vx / 10, y: t.y + 1.25 + 0.03, z: t.z - vz / 10, vx, vy: 0.3, vz, life: 2, pw: 1 });
  }, t);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.straw.rocks as number), { timeout: 5_000 }).toBeGreaterThan(before.rocks);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.toast-item')].map((e) => e.textContent ?? '').join(' | ')), { timeout: 5_000 }).toMatch(/🎯.*\+3/);
  const txt = await page.evaluate(() => [...document.querySelectorAll('.toast-item')].map((e) => e.textContent ?? '').join(' | '));
  console.log('toast', txt);
  // S-ce732b8: a soft straw thud, played by the audio engine
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.straw.heard as number), { timeout: 3_000 }).toBeGreaterThan(0);
  // S-391449a: the arrow stays stuck in the straw
  expect(await page.evaluate(() => (window as any).__tfB1.straw.stuck as number)).toBe(1);
  // S-d15d60b: four more hits make a round of 5 → the round score
  for (let k = 0; k < 4; k++) {
    await page.evaluate(([t, k]) => {
      const st = (window as any).__tf.state;
      const vx = -Math.sin(t.yaw) * 30;
      const vz = -Math.cos(t.yaw) * 30;
      const off = (k - 1.5) * 0.12;
      st.projectiles.push({ id: 'qa-arrow' + k, kind: 'dart', tool: 'bow', owner: st.activeId, x: t.x - vx / 10 + Math.cos(t.yaw) * off, y: t.y + 1.25 + 0.03 + off, z: t.z - vz / 10 - Math.sin(t.yaw) * off, vx, vy: 0.3, vz, life: 2, pw: 1 });
    }, [t, k] as const);
    await page.waitForTimeout(250);
  }
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('.toast-item')].map((e) => e.textContent ?? '').join(' | ')), { timeout: 5_000 }).toMatch(/Round: \d+ of 15/);
  const stuck = await page.evaluate(() => (window as any).__tfB1.straw.stuck as number);
  console.log('stuck', stuck, await page.evaluate(() => [...document.querySelectorAll('.toast-item')].map((e) => e.textContent ?? '').join(' | ')));
  expect(stuck).toBe(5);
  await page.evaluate((t) => { (window as any).__tf.command({ type: 'look', yaw: t.yaw + Math.PI, pitch: 0.12 }); }, t);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/straw-target-arrows-956x440.png' });
  await browser.close();
});
