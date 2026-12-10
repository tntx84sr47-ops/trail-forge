/* S-f4b6f34 — real client 956x440: a player whose gentle (Family / Classic) first fight is long done plays Hardcore for
   the first time: the bold danger zones come back for that first Hardcore fight, then a separate key turns them off.
   S-d7450bf: that first Hardcore fight opens with one line «Hardcore: hits hurt for real…».
   Shots: docs/shots/first-fight-hc-956x440.png, docs/shots/hc-first-card-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const aidShown = (page: Page) =>
  page.evaluate(() => {
    let on = false;
    (window as any).__tfB1.layers().forEach((l: any) => { if (l.name === 'b1-tele-aid' && l.visible) on = true; });
    return on;
  });

test('S-f4b6f34: the first Hardcore fight is bold again', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    st.familyMode = true;
    st.a11y.contrast = false;
    st.a11y.colorblind = false;
    localStorage.setItem('tf.b1.firstFightAid', '1'); // the gentle first fight was long ago
    localStorage.removeItem('tf.b1.firstFightAid.hc');
  });
  const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.firstAid, tele: (window as any).__tfB1.feel.telegraphs as number, hc: localStorage.getItem('tf.b1.firstFightAid.hc') }));
  await expect.poll(async () => (await stats()).on, { timeout: 10_000 }).toBe(false); // Family: done
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true; // an adult with the PIN
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    tf.command({ type: 'look', yaw: 0, pitch: 0.35 });
  });
  await expect.poll(async () => (await stats()).on, { timeout: 10_000 }).toBe(true);
  expect((await stats()).key).toBe('tf.b1.firstFightAid.hc');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.player.hp = st.player.hpMax ?? 100;
    const p = st.player.position;
    const x = p.x + 0.5, z = p.z + 3;
    st.combat.mobs.push({ uid: 'qa_wolf', id: 'touched_wolf', x, y: tf.heightAt(x, z), z, yaw: Math.PI, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x, z }, target: st.activeId });
  });
  await expect.poll(async () => (await stats()).tele, { timeout: 90_000, intervals: [50] }).toBeGreaterThanOrEqual(1);
  await expect.poll(() => aidShown(page), { timeout: 10_000, intervals: [30] }).toBe(true);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.hcCard.shown as number), { timeout: 30_000 }).toBe(1);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 5_000 }).toMatch(/hits hurt for real/);
  await page.screenshot({ path: 'docs/shots/hc-first-card-956x440.png' });
  await page.screenshot({ path: 'docs/shots/first-fight-hc-956x440.png' });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.combat.mobs = st.combat.mobs.filter((m: any) => m.uid !== 'qa_wolf');
  });
  await expect.poll(async () => (await stats()).on, { timeout: 60_000 }).toBe(false);
  expect((await stats()).hc).toBe('1');
  expect(await page.evaluate(() => localStorage.getItem('tf.b1.firstFightAid'))).toBe('1');
  expect(await page.evaluate(() => (window as any).__tfB1.hcCard.shown)).toBe(1); // once
  await browser.close();
});
