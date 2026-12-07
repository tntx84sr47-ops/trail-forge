/* LEAD P0-2 (COMBAT) — the boss reward lies on the ground (real client, 956x440, a real CDP tap on "Strike").
   Hardcore, Tinnik's first finish: the materials and the trophy are tossed out of him into piles at his spot, the toasts
   say what lies there and "walk over it"; walking over the piles puts everything in the bag (the trophy whole, with uid).
   Shot: docs/shots/p0-boss-pile-<TF_TAG>-956x440.png (TF_TAG=before|after; before = main: paid silently into the bag). */
import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const TAG = process.env.TF_TAG ?? 'after';

test('P0-2: Tinnik\'s first finish drops his reward on the ground; walking over it fills the bag', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.pet.task = 'idle';
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.timeOfDay = 0.5;
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 0, doneAt: -1e9 };
    const p = st.player.position;
    p.x = 255 - 12;
    p.z = -195;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.bar = 1;
    b.mode = 'recover';
    b.t = -60;
    b.cur = null;
    const p = tf.state.player.position;
    p.x = b.x - 2.5;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.15 });
  });
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 10_000 });
  // every toast as it appears (each lives 3 s; the step back + screenshot can outlast that on a slow machine)
  await page.evaluate(() => {
    const w = window as any;
    w.__toasts = [];
    new MutationObserver((ms) => {
      for (const m of ms) for (const n of m.addedNodes) w.__toasts.push((n as HTMLElement).textContent ?? '');
    }).observe(document.getElementById('toastStack')!, { childList: true });
  });
  const inv0 = await page.evaluate(() => (window as any).__tf.state.inventory.length as number);
  await tap(cdp, await centerOf(page, '#b1Strike'));
  await page.waitForFunction(() => (window as any).__tf.state.combat.bosses.some((b: any) => b.id === 'boss_tinnik' && b.mode === 'defeated'), null, { timeout: 5_000 });
  // step back to see the piles around him (away from them: nothing is picked up yet)
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = tf.state.player.position;
    p.x = b.x - 7;
    p.z = b.z - 3.5;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2 + 0.45, pitch: -0.5 });
  });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `docs/shots/p0-boss-pile-${TAG}-956x440.png` });
  if (TAG === 'before') {
    await browser.close();
    return;
  }
  const piles = await page.evaluate(() => ((window as any).__tf.state.drops ?? []).filter((d: any) => d.id.startsWith('bp')).map((d: any) => ({ x: d.x, z: d.z, item: d.item, uid: d.row?.uid ?? '' })));
  const toasts = await page.evaluate(() => (window as any).__toasts as string[]);
  console.log('P0-2 piles', JSON.stringify(piles), 'toasts', JSON.stringify(toasts));
  expect(piles.length).toBeGreaterThanOrEqual(2);
  expect(piles.filter((p: any) => p.uid).length).toBe(1);
  expect(toasts.join(' ')).toContain('on the ground');
  expect(toasts.join(' ')).not.toContain('met again');
  // walk over every pile
  for (const p of piles) {
    await page.evaluate(([x, z]) => {
      const tf = (window as any).__tf;
      const pp = tf.state.player.position;
      pp.x = x;
      pp.z = z;
      pp.y = tf.heightAt(x, z) + 0.1;
    }, [p.x, p.z]);
    await page.waitForFunction((id) => !((window as any).__tf.state.drops ?? []).some((d: any) => d.id.startsWith('bp') && Math.hypot(d.x - id[0], d.z - id[1]) < 0.05), [p.x, p.z], { timeout: 5_000 });
  }
  const gearUid = piles.find((p: any) => p.uid)!.uid;
  expect(await page.evaluate((u) => (window as any).__tf.state.inventory.some((r: any) => r.uid === u), gearUid)).toBe(true);
  expect(await page.evaluate(() => (window as any).__tf.state.inventory.length as number)).toBeGreaterThan(inv0);
  await browser.close();
});
