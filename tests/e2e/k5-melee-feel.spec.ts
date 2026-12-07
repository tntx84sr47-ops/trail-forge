/* COMBAT K5 — Hardcore melee feel in the real client (956x440, touch): a real tap on Strike with the hammer and then
   the sickle on a boar 1.6 m ahead — each blow lands (the boar loses bar) and the camera kicks toward the boar for a
   few frames (feelStats.kicks). The per-class weights (hammer heaviest) are pinned in tests/k5-melee-feel.test.ts.
   Shot: docs/shots/k5-melee-feel-956x440.png (right after the hammer blow). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('K5: hammer and sickle blows kick the camera and weigh by weapon class', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.combat.mobs.length = 0;
    const p0 = st.player.position;
    p0.x += 40;
    p0.z -= 25;
    p0.y = tf.heightAt(p0.x, p0.z) + 0.1;
    for (const id of ['hammer', 'sickle']) if (!st.inventory.some((r: any) => r.id === id)) st.inventory.push({ id, qty: 1 });
    if (!st.hotbar.includes('hammer')) tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'hammer' });
    if (!st.hotbar.includes('sickle')) tf.command({ type: 'setHotbarItem', slot: 4, itemId: 'sickle' });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p0.x - 60, z: p0.z - 60 });
  });
  const put = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const p = st.player.position;
      const yaw = st.player.yaw + 0.5; // 28° to the side: inside every arc, not hidden behind the hero
      const x = p.x + Math.sin(yaw) * 1.6;
      const z = p.z + Math.cos(yaw) * 1.6;
      st.combat.mobs = st.combat.mobs.filter((m: any) => m.uid !== 'k5_boar');
      st.combat.mobs.push({ uid: 'k5_boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'stagger', t: -20, bar: 4000, barMax: 4000, home: { x, z }, target: null });
    });
  const blow = async (tool: string, shot?: string) => {
    await page.evaluate((t) => {
      const tf = (window as any).__tf;
      tf.command({ type: 'hotbar', slot: tf.state.hotbar.indexOf(t) });
    }, tool);
    await put();
    await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLElement | null)?.hidden, null, { timeout: 8_000 });
    await put();
    const k0 = await page.evaluate(() => (window as any).__tfB1.feel.kicks as number);
    const box = (await page.locator('#b1Strike').boundingBox())!;
    await tap(cdp, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await page.waitForFunction((k) => (window as any).__tfB1.feel.kicks > k, k0, { timeout: 5_000 });
    if (shot) await page.screenshot({ path: shot });
    await page.waitForTimeout(400);
    return page.evaluate((k) => {
      const st = (window as any).__tf.state;
      const b = st.combat.mobs.find((m: any) => m.uid === 'k5_boar');
      return { kicks: (window as any).__tfB1.feel.kicks - k, lost: b ? b.barMax - b.bar : -1, reactions: (window as any).__tfB1.feel.reactions };
    }, k0);
  };
  const hammer = await blow('hammer', 'docs/shots/k5-melee-feel-956x440.png');
  await page.waitForTimeout(800);
  const sickle = await blow('sickle');
  console.log('K5 melee feel', { hammer, sickle });
  expect(hammer.kicks).toBeGreaterThan(0);
  expect(sickle.kicks).toBeGreaterThan(0);
  expect(hammer.lost).toBeGreaterThan(0);
  expect(sickle.lost).toBeGreaterThan(0);
  await browser.close();
});
