/* S-ff70957 — the Hardcore dusk hint (real client, 956x440). Hardcore, dusk, the player far from any fire: the banner
   says "At night the Murk hunts those in the dark: light a fire" once; the same dusk in Family says nothing.
   Shot: docs/shots/dusk-hint-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-ff70957: Hardcore dusk hint in the dark, none in Family', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightHint.hc', '1'); // S-1f4a94a the Hardcore card is its own
    st.combat.mobs.length = 0;
    st.familyMode = true; // Family first: dusk says nothing
    st.timeOfDay = 0.74;
  });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__tfB1.dusk.shown), 'no dusk hint in Family').toBe(0);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.timeOfDay = 0.5; // daylight re-arms the evening
  });
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    // far from the camp, villages and fires
    const p = st.player.position;
    const far = (x: number, z: number) => [st.camp, ...(st.builds ?? []), ...(st.villages ?? []).map((v: any) => v.center)].every((c: any) => !c || Math.hypot(c.x - x, c.z - z) > 40);
    for (let r = 60; r < 600; r += 20) {
      if (far(p.x + r, p.z)) { p.x += r; break; }
    }
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    st.timeOfDay = 0.74;
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.dusk.shown), { timeout: 10_000 }).toBe(1);
  const text = await page.locator('#b1DungeonBanner').textContent();
  expect(text).toMatch(/Murk hunts those in the dark|Муть ищет тех, кто в темноте/);
  await page.screenshot({ path: 'docs/shots/dusk-hint-956x440.png' });
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => (window as any).__tfB1.dusk.shown), 'once per evening').toBe(1);
  await browser.close();
});
