/* S-833d825 (COMBAT P0) — Family: the reticle over a creature that is already calming is a soft amber, not red (real
   client, 956x440). Same set-up as LEAD P0-5 (b1-aim-target.spec.ts): Family + blowpipe, a touched wolf 7 m ahead on the
   camera line (a wolf, not the Murk slug: by day a Murk melts, so its bar is never full). Full calm bar → red (#ff5a4a) as before; half bar → amber; the same half bar in Hardcore → red.
   S-9085f3c: at half bar an amber arc around the ring is half filled; none in Hardcore.
   Shots: docs/shots/s833-aim-{full,calming}-956x440.png, calm-arc-956x440.png (zoomed). */
import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const RED = 'rgb(255, 90, 74)';
const AMBER = 'rgb(249, 186, 87)';

const look = (page: Page) =>
  page.evaluate(() => {
    const dot = document.querySelector('.center-dot') as HTMLElement | null;
    const ring = document.querySelector('.reticle') as HTMLElement | null;
    return {
      id: (window as any).__tf.state.aimTargetId,
      calming: dot?.classList.contains('calming') ?? false,
      dot: dot ? getComputedStyle(dot).backgroundColor : '',
      ring: ring && !ring.hidden ? getComputedStyle(ring).borderTopColor : '',
    };
  });

test('S-833d825: amber reticle over a calming creature in Family, red otherwise', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    localStorage.setItem('tf.b1.firstFightHint', '1'); // S-1f4a94a: the amber line waits for the controls card, which is not under test here
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 }); // S-1f4a94a: no «where is the sling» line either
    if (!st.hotbar.includes('dart_rifle')) {
      st.inventory.push({ id: 'dart_rifle', qty: 1 });
      tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
    }
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('dart_rifle') });
    for (const a of st.animals) a.x += 500;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.combat.mobs.length = 0;
    const p = st.player.position;
    tf.command({ type: 'look', yaw: 0, pitch: 0.24 });
    (window as any).__qaBar = 40;
    st.combat.mobs.push({ uid: 'qa_slug', id: 'touched_wolf', x: p.x, y: 0, z: p.z + 7, yaw: Math.PI, mode: 'idle', t: 0, bar: 40, barMax: 40, home: { x: p.x, z: p.z + 7 } });
    const hold = () => {
      const mm = st.combat.mobs.find((x: any) => x.uid === 'qa_slug');
      if (mm) {
        mm.x = p.x; mm.z = p.z + 7; mm.y = tf.heightAt(mm.x, mm.z); mm.mode = 'idle';
        mm.bar = (window as any).__qaBar; // the test holds the bar where it wants it
      }
      requestAnimationFrame(hold);
    };
    hold();
  });
  await page.waitForTimeout(1200);
  const full = await look(page);
  console.log('S833 full', JSON.stringify(full));
  expect(full.id).toBe('mob:qa_slug');
  expect(full.calming).toBe(false);
  expect(full.dot).toBe(RED);
  await page.screenshot({ path: 'docs/shots/s833-aim-full-956x440.png' });

  await page.evaluate(() => ((window as any).__qaBar = 20));
  await page.waitForTimeout(600);
  const half = await look(page);
  console.log('S833 calming', JSON.stringify(half));
  expect(half.id).toBe('mob:qa_slug');
  expect(half.calming).toBe(true);
  expect(half.dot).toBe(AMBER);
  if (half.ring) expect(half.ring).toBe(AMBER);
  expect(await page.evaluate(() => (window as any).__tfB1.aimCalm.on)).toBe(true);
  // S-9085f3c: the calm bar as an amber arc around the ring, half filled at half bar
  const arc = await page.evaluate(() => {
    const a = document.querySelector('.reticle .b1-calm-arc') as HTMLElement | null;
    const r = a?.getBoundingClientRect();
    return a ? { shown: getComputedStyle(a).display !== 'none', calm: a.style.getPropertyValue('--calm'), w: r!.width } : null;
  });
  console.log('S9085 arc', JSON.stringify(arc));
  expect(arc?.shown).toBe(true);
  expect(Number(arc?.calm)).toBeCloseTo(0.5, 2);
  expect(arc!.w).toBeGreaterThan(20);
  // S-3eb4dd5: the first amber on this device says what it means (once)
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.amberHint.shown), { timeout: 5000 }).toBe(1);
  expect(await page.locator('#b1DungeonBanner').textContent()).toMatch(/amber|жёлтым/);
  await page.screenshot({ path: 'docs/shots/s833-aim-calming-956x440.png' });
  await page.screenshot({ path: 'docs/shots/calm-arc-956x440.png', clip: { x: 478 - 90, y: 202 - 70, width: 180, height: 140 } });

  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
  });
  await page.waitForTimeout(600);
  const hc = await look(page);
  console.log('S833 hardcore', JSON.stringify(hc));
  expect(hc.calming).toBe(false);
  expect(await page.evaluate(() => { const a = document.querySelector('.reticle .b1-calm-arc'); return !a || getComputedStyle(a).display === 'none'; }), 'no arc in Hardcore').toBe(true);
  if (hc.id) expect(hc.dot).toBe(RED);
  await browser.close();
});
