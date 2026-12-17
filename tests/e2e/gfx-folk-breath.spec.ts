import { test, expect } from '@playwright/test';
import { cleanUi, heroFront, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-50 «breath in the cold» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A cold foggy morning near the mountains (the snowline pinned 25 m above the hero):
 * the hero, Jacqueline, Adam (the toddler) and the horses breathe out white puffs; the warm day: none. ?folkbreath=0: none.
 * SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number }; // eslint-disable-line @typescript-eslint/no-explicit-any
type FB = { puffs: number; cold: number; by: Record<string, number>; qaNow?: unknown };

async function setup(query: string, timeOfDay: number, weather: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(([t, w]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = t;
    st.weather = w;
    const p = st.player.position;
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const a of st.animals ?? []) if (Math.hypot(a.x - p.x, a.z - p.z) < 14) { a.x = p.x + 30; a.z = p.z + 30; }
    st.hotbar[st.hotbarIndex] = null;
    const h = (st.horses ?? [])[0];
    if (h) { h.mounted = false; h.x = p.x + 2.2; h.z = p.z + 1.2; h.y = tf.heightAt(h.x, h.z); h.yaw = Math.PI / 2; }
  }, [timeOfDay, weather] as const);
  return o;
}
/** The snowline pinned 25 m above the hero: the ground stays bare, the air is mountain-cold (as beast-breath.spec does). */
const coldAir = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfSnow: { force(y: number): void } };
    const p = w.__tf.state.player.position;
    w.__tfSnow.force(w.__tf.heightAt(p.x, p.z) + 25);
  });
const stats = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const B = (window as unknown as { __tfFolkBreath?: FB }).__tfFolkBreath;
    return B ? (JSON.parse(JSON.stringify(B)) as FB) : null;
  });

test('GFX-50: on a cold foggy dawn the family and the horse breathe white puffs; none on a warm day', async () => {
  test.setTimeout(300_000);
  const warm = await setup('?gpu=1', 0.5, 'clear');
  await warm.page.waitForTimeout(6000);
  const w = (await stats(warm.page))!;
  await warm.browser.close();
  expect(w.cold).toBeLessThan(0.45);
  expect(w.puffs).toBe(0);

  const { browser, page, errors } = await setup('?gpu=1', 0.26, 'fog');
  await coldAir(page);
  await page.waitForTimeout(4000);
  const natural = (await stats(page))!.puffs;
  await page.evaluate(() => (window as unknown as { __tfFolkBreath: { qaNow(): void } }).__tfFolkBreath.qaNow());
  await page.waitForTimeout(1200);
  const c = (await stats(page))!;
  console.log('FB', JSON.stringify(c));
    expect(c.cold).toBeGreaterThanOrEqual(0.45);
  expect(c.by.hero ?? 0).toBeGreaterThanOrEqual(1);
  expect(c.puffs).toBeGreaterThanOrEqual(natural + 3); // the hero, Jacqueline / Adam and the horses (budget 6 at once)
  expect(Object.keys(c.by).some((k) => k.startsWith('horse:'))).toBe(true);
  // the camera in front of the hero's face (negative distance), the horse beside; everyone breathes out now
  await heroFront(page, -1.9, 1.0, 0.55, 0.8);
  await cleanUi(page);
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window as unknown as { __tfFolkBreath: { qaNow(): void } }).__tfFolkBreath.qaNow());
  await page.waitForTimeout(350);
  await page.screenshot({ path: 'docs/shots/gfx50-breath-cold-dawn.png' });
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&folkbreath=0', 0.26, 'fog');
  await coldAir(off.page);
  await off.page.waitForTimeout(4000);
  expect(await stats(off.page)).toBeNull();
  await off.browser.close();
});
