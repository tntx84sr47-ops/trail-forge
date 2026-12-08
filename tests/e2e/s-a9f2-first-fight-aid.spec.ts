/* S-a9f217c — real client 956x440, Family, a fresh device (no first fight yet), contrast and colorblind off: a touched
   wolf comes at the player and telegraphs — the bold danger-zone overlay (CQ4-6) is drawn anyway. When the fight is over
   (no creature fighting near for 8 s) it turns off for this profile and the key is kept. Shot: docs/shots/first-fight-aid-956x440.png */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const aidShown = (page: Page) =>
  page.evaluate(() => {
    let on = false;
    (window as any).__tfB1.layers().forEach((l: any) => { if (l.name === 'b1-tele-aid' && l.visible) on = true; });
    return on;
  });

test('S-a9f217c: the first fight shows the danger zones bold', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    st.a11y.contrast = false;
    st.a11y.colorblind = false;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.removeItem('tf.b1.firstFightAid');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    tf.command({ type: 'look', yaw: 0, pitch: 0.35 });
    const x = p.x + 0.5, z = p.z + 3;
    st.combat.mobs.push({ uid: 'qa_wolf', id: 'touched_wolf', x, y: tf.heightAt(x, z), z, yaw: Math.PI, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x, z }, target: st.activeId });
  });
  const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.firstAid, tele: (window as any).__tfB1.feel.telegraphs as number, key: localStorage.getItem('tf.b1.firstFightAid') }));
  expect((await stats()).on).toBe(true);
  await expect.poll(async () => (await stats()).tele, { timeout: 90_000, intervals: [50] }).toBeGreaterThanOrEqual(1);
  await expect.poll(() => aidShown(page), { timeout: 10_000, intervals: [30] }).toBe(true);
  expect(await page.evaluate(() => (window as any).__tf.state.a11y.contrast)).toBe(false);
  await page.screenshot({ path: 'docs/shots/first-fight-aid-956x440.png' });
  // S-ed05fea: a one-line legend for the white line, once, while the first-fight overlay is on
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.legend.shown as number), { timeout: 40_000 }).toBe(1);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 10_000 }).toMatch(/white line runs to the edge|Белая линия бежит/);
  await page.screenshot({ path: 'docs/shots/first-fight-legend-956x440.png' });
  // S-c6c3fc7: the wolf's bite inside the circle (Family: tiredness) brings the legend once more
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.legend.again as number), { timeout: 90_000 }).toBe(1);
  expect((await stats()).fought).toBe(true);
  // the fight ends: the wolf is gone, 8 s of quiet
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.combat.mobs = st.combat.mobs.filter((m: any) => m.uid !== 'qa_wolf');
  });
  await expect.poll(async () => (await stats()).on, { timeout: 60_000 }).toBe(false);
  const s = await stats();
  expect(s.ended).toBe(1);
  expect(s.key).toBe('1');
  await browser.close();
});
