/* S-84accb6 — Family: the lasso has no aim ring, so its calm arc sits around the centre dot, for the creature a lasso
   throw would catch (real client, 956x440). A touched boar 5 m ahead with the lasso in hand: full bar → no arc; 30 %
   bar → amber dot + a 70 % arc; Hardcore → no arc. Shots: docs/shots/lasso-arc-956x440.png (zoomed on the dot). */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const AMBER = 'rgb(249, 186, 87)';

const look = (page: Page) =>
  page.evaluate(() => {
    const dot = document.querySelector('.center-dot') as HTMLElement;
    const a = dot.querySelector('.b1-calm-arc') as HTMLElement | null;
    return {
      lasso: (window as any).__tfB1.aimCalm.lasso as number,
      dot: getComputedStyle(dot).backgroundColor,
      shown: !!a && getComputedStyle(a).display !== 'none',
      calm: a ? Number(a.style.getPropertyValue('--calm')) : 0,
      w: a ? a.getBoundingClientRect().width : 0,
    };
  });

test('S-84accb6: the lasso calm arc around the centre dot', async () => {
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
    if (!st.hotbar.includes('lasso')) {
      st.inventory.push({ id: 'lasso', qty: 1 });
      tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'lasso' });
    }
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('lasso') });
    for (const a of st.animals) a.x += 500;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.combat.mobs.length = 0;
    tf.command({ type: 'look', yaw: 0, pitch: -0.2 });
    (window as any).__qaBar = 90;
    st.combat.mobs.push({ uid: 'qa_boar', id: 'touched_boar', x: 0, y: 0, z: 0, yaw: Math.PI, mode: 'idle', t: 0, bar: 90, barMax: 90, home: { x: 0, z: 0 } });
    const hold = () => {
      const p = st.player.position;
      const mm = st.combat.mobs.find((x: any) => x.uid === 'qa_boar');
      if (mm) {
        mm.x = p.x + Math.sin(st.player.yaw) * 5; mm.z = p.z + Math.cos(st.player.yaw) * 5; mm.y = tf.heightAt(mm.x, mm.z);
        mm.mode = 'idle'; mm.target = null; mm.bar = (window as any).__qaBar;
      }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await page.waitForTimeout(1200);
  const full = await look(page);
  console.log('lasso full', JSON.stringify(full));
  expect(full.shown).toBe(false);
  expect(full.lasso).toBe(0);

  await page.evaluate(() => ((window as any).__qaBar = 27));
  await expect.poll(async () => (await look(page)).shown, { timeout: 10_000 }).toBe(true);
  const half = await look(page);
  console.log('lasso calming', JSON.stringify(half));
  expect(half.dot).toBe(AMBER);
  expect(half.calm).toBeCloseTo(0.7, 2);
  expect(half.w).toBeGreaterThan(18);
  await page.screenshot({ path: 'docs/shots/lasso-arc-956x440.png', clip: { x: 478 - 90, y: 220 - 70, width: 180, height: 140 } });

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  await expect.poll(async () => (await look(page)).shown, { timeout: 10_000 }).toBe(false);
  await browser.close();
});
