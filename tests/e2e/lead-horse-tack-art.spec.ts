import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT's horse tack art on the live horse: on by default (owner 2026-12-10); ?tack=0 keeps the legacy tack untouched. */
async function horseNearby(page: any) {
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    for (const [i, h] of st.horses.entries()) { h.tamed = true; const yaw = st.player.yaw ?? 0; h.x = st.player.position.x + Math.sin(yaw) * (6 + i * 3) + 2; h.z = st.player.position.z + Math.cos(yaw) * (6 + i * 3);
    h.gear = { saddle: { id: 'trail_saddle', g: 1, dur: 40, uid: 'e2e-sd' }, bridle: { id: 'work_bridle', g: 0, dur: 30, uid: 'e2e-br' } }; }
  });
}
for (const gfx of [false, true]) {
  test(`horse tack art ${gfx ? 'drawn by default' : 'absent with ?tack=0'}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, gfx ? '' : '?tack=0');
    await horseNearby(page);
    await page.waitForTimeout(3500);
    if (gfx) {
      await page.waitForFunction(() => (window as any).__tfTack?.synced > 0, null, { timeout: 30_000 });
      const t = await page.evaluate(() => ({ ...(window as any).__tfTack }));
      expect(t.worn, 'the real worn gear is read').toBeGreaterThanOrEqual(1);
      expect(t.legacyTotal).toBeGreaterThan(0);
      expect(t.legacyHidden, 'legacy tack hidden while the art draws the gear').toBe(t.legacyTotal);
    } else {
      expect(await page.evaluate(() => (window as any).__tfTack)).toBeUndefined(); // no flag: the seat is inert
    }
    await page.screenshot({ path: `docs/shots/lead-horse-tack-${gfx ? 'gfx' : 'legacy'}-956x440.png` });
    await browser.close();
  });
}
