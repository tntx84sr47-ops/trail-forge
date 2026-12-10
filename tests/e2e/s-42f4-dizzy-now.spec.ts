/* S-42f44e9 — Family: when a boss turns dizzy the top line says "Tinnik: dizzy — now!" (RU «Тинник: голова кружится —
   давай, сейчас!»), after the name card if that is still up. Real client 956x440: a Tinnik 9 m ahead is put into
   'stagger' (what a net / lasso does) and the call is checked; Hardcore never says it.
   Shot: docs/shots/dizzy-now-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-42f44e9: a dizzy boss gets «dizzy — now!» in Family', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightHint.hc', '1'); // S-1f4a94a the Hardcore card is its own
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0.15, pitch: -0.15 });
    const bx = p.x + 2.5, bz = p.z + 9;
    st.combat.bosses = [{ uid: 'qa_dz', id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 }];
    (window as any).__qaMode = 'idle';
    const hold = () => {
      const b = st.combat.bosses?.find((q: any) => q.uid === 'qa_dz');
      if (b) { b.x = bx; b.z = bz; b.y = tf.heightAt(bx, bz); b.yaw = Math.PI; b.mode = (window as any).__qaMode; b.t = 0.3; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  const enc = () => page.evaluate(() => (window as any).__tfB1.encounter as { cards: number; dizzyCalls: number; lastDizzy: string });
  await expect.poll(async () => (await enc()).cards, { timeout: 30_000 }).toBeGreaterThanOrEqual(1); // the name card first
  await page.evaluate(() => ((window as any).__qaMode = 'stagger'));
  await expect.poll(async () => (await enc()).dizzyCalls, { timeout: 60_000 }).toBe(1);
  expect((await enc()).lastDizzy).toMatch(/^Tinnik: dizzy — now!$|^Тинник: голова кружится — давай, сейчас!$/);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 10_000 }).toMatch(/dizzy — now|кружится/);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/dizzy-now-956x440.png' });
  // Hardcore: a staggered boss shakes, no dizzy, no call
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    (window as any).__qaMode = 'idle';
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => ((window as any).__qaMode = 'stagger'));
  await page.waitForTimeout(4000);
  expect((await enc()).dizzyCalls).toBe(1);
  await browser.close();
});
