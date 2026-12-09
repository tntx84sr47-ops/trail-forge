/* S-bec0ae1 — a parent resets the one-time fight hints (real client, 956x440). The device has seen every hint; the
   parental panel's "Show fight hints again" button clears the keys, a toast confirms, and the first-fight hint shows
   again in the same session when a creature comes near (no reload). Shot: docs/shots/hint-reset-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const KEYS = ['tf.b1.firstFightHint', 'tf.b1.amberHint', 'tf.b1.slingWhere', 'tf.tip.turn.n'];

test('S-bec0ae1: parent reset brings the fight hints back', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate((keys) => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    st.familyMode = true;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.combat.mobs.length = 0;
    for (const k of keys) localStorage.setItem(k, k === 'tf.tip.turn.n' ? '2' : '1');
  }, KEYS);
  const wolf = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      st.panel = null;
      const p = st.player.position;
      st.combat.mobs.push({ uid: 'qa_wolf', id: 'touched_wolf', x: p.x, y: tf.heightAt(p.x, p.z + 8), z: p.z + 8, yaw: Math.PI, mode: 'idle', t: 0, bar: 40, barMax: 40, home: { x: p.x, z: p.z + 8 } });
    });
  const hints = () => page.evaluate(() => (window as any).__tfB1.weapon.hints as number);
  // the hint is said once this session; after that a creature near says nothing
  await wolf();
  await expect.poll(hints, { timeout: 15_000 }).toBeGreaterThan(0);
  await page.evaluate(() => { (window as any).__tf.state.combat.mobs.length = 0; });
  await page.waitForTimeout(500);
  const before = await hints();
  await wolf();
  await page.waitForTimeout(1500);
  expect(await hints(), 'no repeat before the reset').toBe(before);
  await page.evaluate(() => { (window as any).__tf.state.combat.mobs.length = 0; });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'parental' }));
  await page.evaluate(() => { document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true));  });
  const btn = page.locator('[data-p="hints"]');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(page.locator('.toast-item').last()).toContainText(/hints|Подсказки/i);
  const left = await page.evaluate((keys) => keys.filter((k) => localStorage.getItem(k) !== null), KEYS);
  expect(left, 'all one-time hint keys cleared').toEqual([]);
  await page.screenshot({ path: 'docs/shots/hint-reset-956x440.png' });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await wolf();
  await expect.poll(hints, { timeout: 15_000 }).toBeGreaterThan(before);
  expect(await page.evaluate(() => localStorage.getItem('tf.b1.firstFightHint'))).toBe('1');
  await browser.close();
});
