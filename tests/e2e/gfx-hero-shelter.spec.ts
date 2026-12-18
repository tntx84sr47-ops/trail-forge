import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-56 «shelter under a roof for the hero» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). In a real storm the hero
 * stands under a roof piece built over them: the outfit does not soak (the roof is found by the GFX-55 rule); step out
 * from under it and the coat starts soaking. Shot: the hero dry under the roof in the storm. SwiftShader renders it: not
 * an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type GW = { sheltered: boolean; weather: { wet: number; snow: number } };
const gw = (page: import('@playwright/test').Page) => page.evaluate(() => { const g = (window as unknown as { __tfGearWear: GW }).__tfGearWear; return { sheltered: g.sheltered, wet: g.weather.wet }; });

test('GFX-56: under a roof the hero stays dry in a storm; out in the open the coat soaks', async () => {
  test.setTimeout(180_000);
  const { browser, page, errors } = await openPhone('?gpu=1');
  await hideOneOffs(page);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15;
    st.builds = st.builds.filter((b: { id: string; x: number; z: number }) => !((b.id === 'campfire' || b.id === 'furnace' || b.id === 'roof') && Math.hypot(b.x - x0, b.z - z0) < 8));
    st.builds.push({ uid: 'gfx56-roof', id: 'roof', mat: 'wood', x: x0, y: tf.heightAt(x0, z0) + 2.6, z: z0, rot: 0, owner: st.activeId });
    const p = st.player.position;
    p.x = x0; p.z = z0; p.y = tf.heightAt(p.x, p.z) + 0.1;
    (window as unknown as { __tfGearWear: GW }).__tfGearWear.weather.wet = 0;
    st.weather = 'storm';
  });
  await page.waitForTimeout(4000);
  const under = await gw(page);
  expect(under.sheltered).toBe(true);
  expect(under.wet).toBe(0);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position, y = tf.heightAt(p.x, p.z);
    tf.camAt([p.x + 3.2, y + 2.0, p.z + 3.2], [p.x, y + 1.3, p.z]);
  });
  await cleanUi(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/gfx56-hero-under-roof-storm.png' });
  // out from under the roof: soaking starts
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position;
    p.x += 8; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForTimeout(4000);
  const out = await gw(page);
  expect(out.sheltered).toBe(false);
  expect(out.wet).toBeGreaterThan(0);
  expect(errors).toEqual([]);
  await browser.close();
});
