/* B1 C1 — boss mechanics in the real client (956x440, real CDP taps; SwiftShader proves correctness, not GPU time).
   1) Hardcore: next to Tinnik the "Strike" button appears; a real tap on it lands a melee hit (server rule in strike.ts).
   2) Family: the Lost Lights Turtle puzzle — pick up a light, bring it back, the turtle calms by a fifth; stations drawn. */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

const go = (page: Page, x: number, z: number, family: boolean) =>
  page.evaluate(
    ([x, z, family]) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      p.x = x;
      p.z = z;
      p.y = tf.heightAt(x, z) + 0.1;
      tf.state.familyMode = family;
      tf.state.parental.hardcoreUnlocked = !family; // K7: Hardcore = Family off + unlock
      tf.state.timeOfDay = 0.5;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
    },
    [x, z, family] as [number, number, boolean],
  );
const boss = (page: Page, id: string) => page.evaluate((id) => (window as any).__tf.state.combat?.bosses?.find((b: any) => b.id === id) ?? null, id);

test('B1 C1: Hardcore melee — the Strike button shows next to Tinnik and a real tap hits him', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await go(page, 255 + 20, -195, false);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  expect(await page.evaluate(() => (document.getElementById('b1Strike') as HTMLButtonElement).hidden)).toBe(true);
  // Stand 2.5 m in front of him, facing him; freeze his attack machine for a stable test.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    b.mode = 'phase';
    b.t = -60;
    const p = tf.state.player.position;
    p.x = b.x - 2.5;
    p.z = b.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.1 });
    b.mode = 'recover';
    b.cur = null;
  });
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 10_000 });
  const before = (await boss(page, 'boss_tinnik')).bar as number;
  await tap(cdp, await centerOf(page, '#b1Strike'));
  await page.waitForFunction((b0) => ((window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik')?.bar ?? b0) < b0, before, { timeout: 10_000 });
  const after = (await boss(page, 'boss_tinnik')).bar as number;
  console.log('B1 C1 strike', before, '->', after);
  await page.screenshot({ path: 'docs/shots/b1-strike-956x440.png' });
  // Family: the button never shows.
  await page.evaluate(() => ((window as any).__tf.state.familyMode = true));
  await page.waitForFunction(() => (document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 5_000 });
  await browser.close();
});

test('B1 C1: Family — the Lost Lights Turtle calms by a fifth when a light comes back; stations are drawn', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const A = { x: 640, z: 545 };
  await go(page, A.x + 30, A.z, true);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_lost_lights_turtle'), null, { timeout: 30_000 });
  // Lights sit 16 m around the centre (ring, turn 0.3): stand on the first one.
  await go(page, A.x + Math.sin(0.3) * 16, A.z + Math.cos(0.3) * 16, true);
  await page.waitForFunction(() => ((window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_lost_lights_turtle')?.m?.held ?? 0) >= 1, null, { timeout: 20_000 });
  const b0 = await boss(page, 'boss_lost_lights_turtle');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_lost_lights_turtle');
    const p = tf.state.player.position;
    p.x = b.x + 3;
    p.z = b.z + 3;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => ((window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_lost_lights_turtle')?.m?.given ?? 0) >= 1, null, { timeout: 20_000 });
  const b1 = await boss(page, 'boss_lost_lights_turtle');
  expect(b0.bar - b1.bar).toBeCloseTo(b1.barMax / 5, 0);
  // Step back to see the turtle with the four remaining lights around it.
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    p.x = 640 + 22;
    p.z = 545 + 6;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.atan2(-22, -6), pitch: -0.3 });
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/b1-turtle-lights-956x440.png' });
  await browser.close();
});
