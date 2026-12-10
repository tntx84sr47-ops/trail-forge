/* COMBAT K15 — crossbow feel and the non-violent rule in the real client (956x440, touch).
   Hardcore: a crossbow in the hotbar (taken with a real tap), finger 1 holds Aim, finger 2 taps Fire → a bolt flies, the
   Fire orb shows the steel spanning ring (2.6 s, S-8925503) and the bolt sticks in the tree trunk it was aimed at.
   Family and Classic: the same crossbow in the bag and in a hotbar cell is NOT shown in the hotbar, a set-hotbar is refused
   and the crafting list has no crossbow — the item itself stays in the bag. Shots: docs/shots/k15-crossbow-ring-956x440.png,
   docs/shots/k15-crossbow-family-956x440.png. SwiftShader: browser correctness, not a phone. */
import { test, expect, type Page } from '@playwright/test';
import { launch, touch, centerOf, tapExactly, type Finger } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

async function base(page: Page) {
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item,.thought-cloud,.hint-line{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.combat.mobs.length = 0;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.inventory = st.inventory.filter((r: any) => r.id !== 'crossbow');
    st.inventory.push({ id: 'crossbow', qty: 1, uid: 'u_k15', g: 1, dur: 120, eq: 1 });
    st.inventory.push({ id: 'crossbow_bolt', qty: 10 }); // bolts once ITEMS ships crossbow_bolt (I-E9)
  });
}
const hotbarHasCrossbow = (page: Page) => page.evaluate(() => { const st = (window as any).__tf.state; return { inState: st.hotbar.includes('crossbow'), cell3: document.querySelector('#hotbar [data-h="3"]')?.innerHTML ?? '' }; });

test('K15 Hardcore: real Aim + Fire — the reload ring on the Fire orb, a bolt stuck in a trunk', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(VP);
  await base(page);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'crossbow' });
    st.hotbarIndex = 0;
    // the nearest tree: stand 7 m from it and look straight at the trunk (1.2 m up)
    const p = st.player.position;
    const trees = st.resources.filter((r: any) => r.kind === 'tree' && !r.depleted);
    trees.sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    const t = trees[0];
    p.x = t.x - 7; p.z = t.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: 0.06 });
    (window as any).__k15tree = { x: t.x, z: t.z };
  });
  await page.waitForTimeout(800);
  await tapExactly(page, cdp, '#hotbar [data-h="3"]');
  await page.waitForFunction(() => { const st = (window as any).__tf.state; return st.hotbar[st.hotbarIndex] === 'crossbow'; }, null, { timeout: 5_000 });
  const tree0 = await page.evaluate(() => (window as any).__tfB1.shots.tree as number);
  const aim: Finger = { ...(await centerOf(page, '[data-btn="aim"]')), id: 1 };
  const fire: Finger = { ...(await centerOf(page, '[data-btn="fire"]')), id: 2 };
  await touch(cdp, 'touchStart', [aim]);
  await page.waitForTimeout(250);
  await touch(cdp, 'touchStart', [aim, fire]);
  await page.waitForTimeout(60);
  await touch(cdp, 'touchEnd', []);
  // the reload ring shows on the Fire orb while the crossbow is spanned again (S-8925503: steel, not the amber of other tools)
  await page.waitForFunction(() => (window as any).__tfB1.fire.reload < 1, null, { timeout: 3_000 });
  const ring = await page.evaluate(() => { const r = document.querySelector('[data-btn="fire"] .tf-fire-ring') as HTMLElement | null; return { shown: !!r && r.style.display !== 'none', bg: r?.style.background ?? '' }; });
  expect(ring.shown, 'reload ring on the Fire orb').toBe(true);
  expect(ring.bg).toMatch(/159, 198, 224|#9fc6e0/i);
  await page.screenshot({ path: 'docs/shots/k15-crossbow-ring-956x440.png' });
  await page.waitForFunction((t0) => (window as any).__tfB1.shots.tree > t0, tree0, { timeout: 15_000 });
  const st = await page.evaluate(() => (window as any).__tfB1.shots.last);
  console.log('K15 stuck', JSON.stringify(st), 'ring', ring.bg.slice(0, 40));
  expect(st?.where).toBe('tree');
  await browser.close();
});

test('K15 Family and Classic: no crossbow in the hotbar, set-hotbar refused, none in the crafting list; the item stays', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch(VP);
  await base(page);
  // it was put in the hotbar in a Hardcore world; now the world is gentle
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'crossbow' });
    st.hotbarIndex = 0;
    // stations next to the hero, so the crafting list really lists station recipes (the crossbow needs a workbench)
    const p = st.player.position;
    st.builds.push({ uid: 'k15_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0 });
    st.builds.push({ uid: 'k15_fu', id: 'furnace', mat: 'stone', x: p.x - 1.5, y: p.y, z: p.z, rot: 0 });
  });
  const craftText = async () => {
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
    await page.waitForTimeout(600);
    return page.evaluate(() => (document.getElementById('panel')?.innerText ?? document.body.innerText));
  };
  // control: in Hardcore the crossbow is a weapon here (set-hotbar accepted). The crafting list no longer works as the
  // control: at rank 0 it shows «All 19» without the crossbow even in Hardcore (seen 2026-12-10; likely an ITEMS
  // progression gate), so its absence below is checked as before but is not, alone, proof of the mode rule.
  const hcText = await craftText();
  console.log('K15 Hardcore craft list has crossbow:', /crossbow|арбалет/i.test(hcText));
  expect(await page.evaluate(() => (window as any).__tf.state.hotbar[3]), 'Hardcore: the crossbow goes to the hotbar').toBe('crossbow');
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(300);
  for (const mode of ['family', 'classic'] as const) {
    await page.evaluate((mode) => {
      const st = (window as any).__tf.state;
      st.familyMode = mode === 'family';
      st.parental.hardcoreUnlocked = false;
    }, mode);
    await page.waitForTimeout(500);
    const hb = await hotbarHasCrossbow(page);
    expect(hb.cell3, `${mode}: the hotbar cell shows no crossbow`).toContain('hb-empty');
    const refused = await page.evaluate(() => {
      const tf = (window as any).__tf;
      const before = tf.state.hotbar.slice();
      tf.command({ type: 'setHotbarItem', slot: 5, itemId: 'crossbow' });
      return tf.state.hotbar[5] === before[5];
    });
    expect(refused, `${mode}: set-hotbar refused`).toBe(true);
    const text = await craftText();
    expect(/crossbow|арбалет/i.test(text), `${mode}: the crafting list has no crossbow`).toBe(false);
    if (mode === 'family') await page.screenshot({ path: 'docs/shots/k15-crossbow-family-956x440.png' });
    await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
    await page.waitForTimeout(300);
  }
  expect(await page.evaluate(() => (window as any).__tf.state.inventory.some((r: any) => r.uid === 'u_k15')), 'the crossbow stays in the bag').toBe(true);
  await browser.close();
});
