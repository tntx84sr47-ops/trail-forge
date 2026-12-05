/* B1 K9 — Jacqueline during a Family boss fight in the real client (956x440, real CDP taps):
   the Team menu order (real taps) sends her to wait and back to follow; next to Tinnik she helps calm him
   ("soothe" hits lower his calm bar while the hero only stands there), the boss never goes for her, and nobody loses
   health. SwiftShader: browser correctness, not GPU time. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const jac = (page: Page) => page.evaluate(() => ({ ...(window as any).__tf.state.companions.jacqueline }));

test('B1 K9: Jacqueline follows the Team order and helps calm Tinnik in Family @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    tf.command({ type: 'setFamily', on: true });
    tf.state.timeOfDay = 0.5;
    tf.state.pet.task = 'idle'; // only Jacqueline helps in this test
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });

  // 1) Orders by real taps: Team → order (follow → wait), and again (wait → follow).
  expect((await jac(page)).mode).toBe('follow');
  for (const want of ['wait', 'follow']) {
    await tap(cdp, await centerOf(page, '[data-btn="party"]'));
    await page.waitForFunction(() => !(document.getElementById('partyMenu') as HTMLElement).hidden, null, { timeout: 5_000 });
    await tap(cdp, await centerOf(page, '[data-party="jac-order"]'));
    await page.waitForFunction((w) => (window as any).__tf.state.companions.jacqueline.mode === w, want, { timeout: 5_000 });
  }

  // 2) Walk to Tinnik's arena (it spawns when someone is near), Jacqueline follows.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = 255 + 20;
    p.z = -195;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = tf.state.companions.jacqueline;
    j.x = p.x - 2;
    j.z = p.z;
  });
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  const start = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const p = tf.state.player.position;
    // stand 6 m from him; Jacqueline at the hero's side
    p.x = b.x - 6;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    const j = tf.state.companions.jacqueline;
    j.x = b.x - 4.5;
    j.z = b.z + 1.5;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.15 });
    return { bar: b.bar as number, hp: tf.state.vitals.hp as number };
  });
  // she talks to him softly: his calm bar goes down although the hero throws nothing
  await page.waitForFunction((b0) => ((window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik')?.bar ?? b0) < b0 - 3, start.bar, { timeout: 30_000 });
  // The prologue story card (Q1, another lane) reopens at this spot; hide it for the shot only so the fight is visible.
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/b1-jacqueline-boss-956x440.png' });
  const end = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    return { bar: b.bar as number, hp: tf.state.vitals.hp as number, jacInv: tf.state.companions.jacqueline.invulnerable as boolean, jacHp: tf.state.companions.jacqueline.hp as number };
  });
  console.log('B1 K9 Tinnik calm bar', start.bar, '->', end.bar);
  expect(end.hp).toBe(start.hp);
  expect(end.jacInv).toBe(true);
  expect(end.jacHp).toBe(100);
  await browser.close();
});
