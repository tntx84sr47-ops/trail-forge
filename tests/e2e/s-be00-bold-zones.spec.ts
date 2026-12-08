/* S-be00b74 — after the first-fight hint, the first danger circle (attack telegraph) with the bold overlay off brings a
   one-time line: "Hard to see the danger circles? Family & PIN → contrast shows them bolder" (RU too). Real client
   956x440, Family: a touched wolf comes at the player and telegraphs. Shot: docs/shots/bold-zones-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-be00b74: the first danger circle points to the contrast switch', async () => {
  test.setTimeout(150_000);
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
    localStorage.setItem('tf.b1.firstFightHint', '1'); // the first-fight hint was already given on this device
    localStorage.setItem('tf.b1.firstFightAid', '1'); // S-a9f217c: the first fight (bold by default) is over
    localStorage.removeItem('tf.b1.boldZones');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    tf.command({ type: 'look', yaw: 0, pitch: -0.2 });
    const x = p.x + 0.5, z = p.z + 3;
    st.combat.mobs.push({ uid: 'qa_wolf', id: 'touched_wolf', x, y: tf.heightAt(x, z), z, yaw: Math.PI, mode: 'approach', t: 0, bar: 60, barMax: 60, home: { x, z }, target: st.activeId });
  });
  const stats = () => page.evaluate(() => ({ tele: (window as any).__tfB1.feel.telegraphs as number, ...(window as any).__tfB1.boldZones }));
  await expect.poll(async () => (await stats()).tele, { timeout: 90_000 }).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => (await stats()).shown, { timeout: 90_000 }).toBe(1);
  expect((await stats()).last).toMatch(/Hard to see the danger circles\? Family & PIN → contrast|Плохо видно круги опасности/);
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 5_000 }).toMatch(/danger circles|круги опасности/);
  await page.screenshot({ path: 'docs/shots/bold-zones-956x440.png' });
  expect(await page.evaluate(() => localStorage.getItem('tf.b1.boldZones'))).toBe('1');
  await browser.close();
});
