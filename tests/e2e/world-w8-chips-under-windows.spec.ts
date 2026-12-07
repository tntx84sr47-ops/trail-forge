/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W8 (ITEMS request 2026-12-07): the horse rope chip ("Lead <name>") no longer sits over an open window. Next to
 * an own horse the chip shows; with the craft window open it hides; closed again it is back. 956x440 emulated touch.
 * Shot (craft open, no chip over it): docs/shots/world-w8-chips-under-windows-956x440.png.
 */
test('rope chip hides while the craft window is open', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const st = tf.state;
    st.player.mounted = false;
    for (const h of st.horses) { h.mounted = false; if (h.tamed) h.x += 400; }
    const h = st.horses.find((q: any) => !q.tamed);
    h.tamed = true;
    h.summoned = true;
    Object.assign(st.horseLife.ids[h.id], { owner: st.activeId, herd: null, born: -60, stable: null });
    const p = st.player.position;
    p.x += 30; // away from the camp rail (its chips take the spot there)
    p.y = tf.heightAt(p.x, p.z) + 1;
    h.x = p.x + 2; h.z = p.z + 1; h.y = tf.heightAt(h.x, h.z);
    for (let k = 0; k < 3; k++) tf.tick(0.1);
  });
  // no story window either (a dialog is a window too: the chips stay hidden under it)
  const quiet = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.dialog = null;
      if (tf.state.panel === 'dialog') tf.command({ type: 'openPanel', panel: null });
    });
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 8; k++) {
    await quiet();
    if (await skip.first().isVisible().catch(() => false)) await skip.first().tap();
    await page.waitForTimeout(250);
  }
  const chips = page.locator('#tf-lead-chips');
  await expect(chips.locator('[data-lead="on"]')).toBeVisible();
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'craft' }));
  await expect(chips).toBeHidden();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/world-w8-chips-under-windows-956x440.png' });
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await expect(chips.locator('[data-lead="on"]')).toBeVisible();
  await browser.close();
});
