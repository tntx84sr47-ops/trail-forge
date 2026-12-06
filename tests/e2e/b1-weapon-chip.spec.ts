/* LEAD P0-3 (COMBAT) — weapon identity and the first-fight hint (real client, 956x440).
   Family, RU (real tap on the language chip): blowpipe in hand → the chip "Духовая трубка · успокоение 30 · 35 м · …";
   a purple slug comes within 15 m → the banner explains how to calm it (once per phone).
   Hardcore, EN: an axe and a creature near → "Axe · damage 18 · 2.6 m · pace 0.6 s".
   Shot: docs/shots/p0-weapon-chip-<TF_TAG>-956x440.png (TF_TAG=before|after). */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';
const chip = (page: Page) => page.evaluate(() => { const el = document.getElementById('b1WeaponChip'); return el && !el.hidden ? el.textContent ?? '' : ''; });
const banner = (page: Page) => page.evaluate(() => document.getElementById('b1DungeonBanner')?.textContent ?? '');

async function slugAt(page: Page, d: number): Promise<void> {
  await page.evaluate((d) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    st.combat.mobs = st.combat.mobs.filter((m: any) => m.uid !== 'qa_slug');
    st.combat.mobs.push({ uid: 'qa_slug', id: 'murk_slug', x: p.x, y: tf.heightAt(p.x, p.z + d), z: p.z + d, yaw: Math.PI, mode: 'idle', t: 0, bar: 40, barMax: 40, home: { x: p.x, z: p.z + d } });
  }, d);
}

test('P0-3: the held weapon shows its numbers; the first creature near brings the controls hint', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.combat.mobs.length = 0;
    if (!st.hotbar.includes('dart_rifle')) {
      st.inventory.push({ id: 'dart_rifle', qty: 1 });
      tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'dart_rifle' });
    }
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('dart_rifle') });
    tf.command({ type: 'look', yaw: 0, pitch: 0.2 });
  });
  if ((await page.locator('[data-act="lang"]').textContent())?.trim() === 'EN') await tap(cdp, await centerOf(page, '[data-act="lang"]'));
  await page.waitForTimeout(400);
  await slugAt(page, 9);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `docs/shots/p0-weapon-chip-${TAG}-956x440.png` });
  const c1 = await chip(page);
  const b1 = await banner(page);
  console.log('P0-3 Family RU chip:', c1, '| banner:', b1);
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  expect(c1).toBe('Духовая трубка · успокоение 30 · 35 м · 26 м/с · перезарядка 1,2 с');
  expect(b1).toContain('успокаивают');
  expect(await page.evaluate(() => (window as any).__tfB1.weapon.hints)).toBe(1);

  // Hardcore, EN: an axe and a creature 5 m away → the melee numbers; no second hint (once per phone)
  await tap(cdp, await centerOf(page, '[data-act="lang"]'));
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('axe') });
  });
  await slugAt(page, 5);
  await page.waitForFunction(() => (document.getElementById('b1WeaponChip')?.textContent ?? '').startsWith('Axe'), null, { timeout: 5_000 });
  expect(await chip(page)).toBe('Axe · damage 18 · 2.6 m · pace 0.6 s');
  expect(await page.evaluate(() => (window as any).__tfB1.weapon.hints)).toBe(1);
  // nothing near and no ranged tool → no chip
  await page.evaluate(() => {
    (window as any).__tf.state.combat.mobs.length = 0;
  });
  await page.waitForFunction(() => document.getElementById('b1WeaponChip')?.hidden === true, null, { timeout: 5_000 });
  await browser.close();
});

test('CQ3: a legendary axe shows its grade in the chip (damage 22); the sling and bow show in Family too', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.combat.mobs.length = 0;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.inventory = st.inventory.filter((r: any) => r.id !== 'axe' || r.uid === undefined);
    st.inventory.push({ id: 'axe', qty: 1, uid: 777001, g: 4, dur: 200, eq: 1 });
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('axe') });
    tf.command({ type: 'look', yaw: 0, pitch: 0.2 });
  });
  await slugAt(page, 5);
  await page.waitForFunction(() => (document.getElementById('b1WeaponChip')?.textContent ?? '').includes('damage'), null, { timeout: 8_000 });
  const axe = await chip(page);
  console.log('CQ3 Hardcore legendary axe chip:', axe);
  expect(axe).toContain('damage 22');
  await page.screenshot({ path: 'docs/shots/cq3-weapon-grade-956x440.png' });
  // Family: sling in hand → the chip shows its calm (RANGED-1: the sling throws in every mode)
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.combat.mobs.length = 0;
    if (!st.hotbar.includes('sling')) tf.command({ type: 'setHotbarItem', slot: 4, itemId: 'sling' });
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('sling') });
  });
  await page.waitForFunction(() => (document.getElementById('b1WeaponChip')?.textContent ?? '').includes('calm'), null, { timeout: 8_000 });
  console.log('CQ3 Family sling chip:', await chip(page));
  await browser.close();
});
