/* S-6df79c1 — Family: the sling has no aim ring, so while aiming at a creature that is calming the centre dot turns
   amber and a calm arc fills around it (like the lasso, S-84accb6). Real client 956x440: sling in hand, Aim on, a touched
   wolf 7 m ahead with its calm bar held at 40 % → arc 60 %; Hardcore → no arc.
   Shot: docs/shots/sling-dot-arc-956x440.png (zoomed on the dot). */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const AMBER = 'rgb(249, 186, 87)';

const look = (page: Page) =>
  page.evaluate(() => {
    const dot = document.querySelector('.center-dot') as HTMLElement;
    const ring = document.querySelector('.reticle') as HTMLElement | null;
    const a = dot.querySelector('.b1-calm-arc') as HTMLElement | null;
    return {
      id: (window as any).__tf.state.aimTargetId as string | null,
      ringHidden: !ring || ring.hidden,
      dot: getComputedStyle(dot).backgroundColor,
      shown: !!a && getComputedStyle(a).display !== 'none',
      calm: a ? Number(a.style.getPropertyValue('--calm')) : 0,
    };
  });

test('S-6df79c1: the sling calm arc around the centre dot', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    localStorage.setItem('tf.b1.firstFightHint.hc', '1'); // S-1f4a94a the Hardcore card is its own
    localStorage.setItem('tf.b1.amberHint', '1');
    if (!st.hotbar.includes('sling')) {
      st.inventory.push({ id: 'sling', qty: 1 });
      tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    }
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('sling') });
    for (const a of st.animals) a.x += 500;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.combat.mobs.length = 0;
    const p = st.player.position;
    tf.command({ type: 'look', yaw: 0, pitch: 0.24 });
    tf.command({ type: 'aim', on: true });
    st.combat.mobs.push({ uid: 'qa_wolf', id: 'touched_wolf', x: p.x, y: 0, z: p.z + 7, yaw: Math.PI, mode: 'idle', t: 0, bar: 16, barMax: 40, home: { x: p.x, z: p.z + 7 } });
    const hold = () => {
      const mm = st.combat.mobs.find((x: any) => x.uid === 'qa_wolf');
      if (mm) { mm.x = p.x; mm.z = p.z + 7; mm.y = tf.heightAt(mm.x, mm.z); mm.mode = 'idle'; mm.target = null; mm.bar = 16; }
      if (!st.player.aiming) tf.command({ type: 'aim', on: true });
      requestAnimationFrame(hold);
    };
    hold();
  });
  await expect.poll(async () => (await look(page)).shown, { timeout: 15_000 }).toBe(true);
  const on = await look(page);
  console.log('sling arc', JSON.stringify(on));
  expect(on.id).toBe('mob:qa_wolf');
  expect(on.ringHidden).toBe(true);
  expect(on.dot).toBe(AMBER);
  expect(on.calm).toBeCloseTo(0.6, 2);
  await page.screenshot({ path: 'docs/shots/sling-dot-arc-956x440.png', clip: { x: 478 - 90, y: 220 - 70, width: 180, height: 140 } });

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  await expect.poll(async () => (await look(page)).shown, { timeout: 10_000 }).toBe(false);
  await browser.close();
});
