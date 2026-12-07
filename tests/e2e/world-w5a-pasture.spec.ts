/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W5a in the real game: every stable has a fenced paddock beside it (posts and two rails, a gate gap toward the
 * stable), and a retired horse grazes inside it. 956x440 emulated touch (not an iPhone).
 * Shot: docs/shots/world-w5a-pasture-956x440.png.
 */
test('pasture fence: a paddock beside the stable, the retired horse grazes inside', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const st = tf.state;
    const s = st.horseLife?.stables?.[0];
    if (!s) return null;
    // one of the wild horses retires on this stable's pasture (as H6b would put an old horse of yours there)
    const h = st.horses.find((q: any) => !q.tamed);
    h.tamed = true;
    h.summoned = true;
    Object.assign(st.horseLife.ids[h.id], { owner: st.activeId, herd: null, born: -9000, stable: null });
    (st.horseLife.retired ??= {})[h.id] = { stable: s.id, day: 0 };
    st.player.mounted = false;
    for (const q of st.horses) q.mounted = false;
    for (let k = 0; k < 20; k++) tf.tick(0.1);
    await new Promise((res) => setTimeout(res, 400));
    const stats = (window as any).__tfPasture;
    return { stable: s.id, id: h.id, paddocks: stats.paddocks, posts: stats.posts, rails: stats.rails };
  });
  expect(r).not.toBeNull();
  expect(r!.paddocks).toBeGreaterThan(0);
  expect(r!.posts).toBeGreaterThan(8 * r!.paddocks);
  expect(r!.rails).toBeGreaterThan(6 * r!.paddocks);
  // stand outside the paddock on the far side from the stable, looking across it at the horse and the stable
  const view = await page.evaluate(async (a: { stable: string; id: string }) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const s = st.horseLife.stables.find((q: any) => q.id === a.stable);
    const h = st.horses.find((q: any) => q.id === a.id);
    // the paddock centre is where the retired horse grazes about
    let cx = 0, cz = 0;
    for (let k = 0; k < 40; k++) { tf.tick(0.5); cx += h.x / 40; cz += h.z / 40; }
    const dx = cx - s.x, dz = cz - s.z, d = Math.hypot(dx, dz) || 1;
    const p = st.player.position;
    p.x = cx + (dx / d) * 10 + (-dz / d) * 5;
    p.z = cz + (dz / d) * 10 + (dx / d) * 5;
    p.y = tf.heightAt(p.x, p.z) + 1;
    st.player.yaw = Math.atan2(cx - p.x, cz - p.z);
    st.player.pitch = -0.35;
    if (st.companion) { st.companion.x = p.x + 40; st.companion.z = p.z + 40; }
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.dialog = null;
    if (st.companions?.jacqueline) st.companions.jacqueline.present = false;
    return { inside: Math.hypot(h.x - cx, h.z - cz) < 6.5 };
  }, r!);
  expect(view.inside).toBe(true);
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w5a-pasture-956x440.png' });
  await browser.close();
});
