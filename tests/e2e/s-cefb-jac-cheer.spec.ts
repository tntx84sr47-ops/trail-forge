/* S-cefbbfb — real client 956x440, Family: a big creature calmed with Jacqueline next to the player → after the «Calmed»
   line the banner says «Jacqueline: Hooray! …» once; a second big calm does not repeat it,
   and that boar's own «Calmed» line waits for the banner (S-4dcd58c) instead of being dropped. */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const boar = (page: Page, uid: string, dx: number) => page.evaluate(({ uid, dx }) => {
  const tf = (window as any).__tf;
  const st = tf.state;
  const p = st.player.position;
  const x = p.x + dx, z = p.z + 5;
  st.combat.mobs.push({ uid, id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: Math.PI / 2, mode: 'calmed', t: 0, bar: 0, barMax: 90, home: { x, z }, target: null });
}, { uid, dx });

test('S-cefbbfb: Jacqueline cheers on the first big calm, once', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.removeItem('tf.b1.jacCheer');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: 0, pitch: -0.2 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', present: true, mode: 'stay', x: p.x - 3, z: p.z + 2 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
  });
  await boar(page, 'qa_boar1', 0.8);
  const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.jacCheer, banner: document.getElementById('b1DungeonBanner')?.textContent ?? '' }));
  await expect.poll(async () => (await stats()).said, { timeout: 40_000 }).toBe(1);
  const s = await stats();
  console.log('cheer', JSON.stringify(s));
  expect(s.last).toMatch(/^(Jacqueline: Hooray!|Жаклин: Ура!)/);
  await expect.poll(async () => (await stats()).banner, { timeout: 5_000 }).toContain(s.last.slice(0, 10));
  await page.screenshot({ path: 'docs/shots/jac-cheer-956x440.png' });
  expect(await page.evaluate(() => localStorage.getItem('tf.b1.jacCheer'))).toBe('1');
  // S-4dcd58c: a second boar calmed while she speaks — its «Calmed» line waits for the banner instead of being dropped
  const b0 = await page.evaluate(() => (window as any).__tfB1.mobFinish.banners as number);
  await page.waitForTimeout(1500); // past the 4 s gap for the same name, while she still speaks
  await boar(page, 'qa_boar2', -1.5);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.mobFinish.banners as number), { timeout: 20_000 }).toBe(b0 + 1);
  const mf = await page.evaluate(() => ({ ...(window as any).__tfB1.mobFinish }));
  console.log('second calm', JSON.stringify(mf));
  expect(mf.waited).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(4000);
  expect((await stats()).said).toBe(1);
  await browser.close();
});
