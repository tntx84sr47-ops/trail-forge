/* S-d47587d — real client 956x440, Classic: Tinnik steps into a new phase and a ring of dust puffs rises at its feet
   (the shared particle pool). Shot: docs/shots/shake-dust-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-d47587d: a dust ring at the boss feet as it shakes into a new phase', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightHint.hc', '1'); // S-1f4a94a the Hardcore card is its own
    localStorage.setItem('tf.b1.firstFightAid', '1');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.05, pitch: -0.12 }); // level-ish: the boss and the ground at its feet
    const bx = p.x + 0.8, bz = p.z + 11;
    st.combat.bosses = [{ uid: 'qa_sd', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'approach', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    (window as any).__qaMode = 'approach';
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_sd');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = (window as any).__qaMode; b.t = 0.3; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await page.waitForTimeout(2500); // the view exists and has seen 'approach'
  const s0 = await page.evaluate(() => ({ ...(window as any).__tfB1.shakeDust }));
  await page.evaluate(() => { (window as any).__qaMode = 'phase'; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.shakeDust.rings), { timeout: 10_000, intervals: [30] }).toBe(s0.rings + 1);
  await page.waitForTimeout(250); // the puffs rise
  await page.screenshot({ path: 'docs/shots/shake-dust-956x440.png' });
  const s1 = await page.evaluate(() => ({ ...(window as any).__tfB1.shakeDust }));
  expect(s1.puffs - s0.puffs).toBe(6);
  expect(s1.last).toBe('qa_sd');
  await page.waitForTimeout(1500); // staying in phase raises no more dust
  expect((await page.evaluate(() => (window as any).__tfB1.shakeDust.rings))).toBe(s0.rings + 1);
  await browser.close();
});
