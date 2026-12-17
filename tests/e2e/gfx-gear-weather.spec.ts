import { test, expect } from '@playwright/test';
import { cleanUi, heroFront, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-48 «weather on what you wear» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero wears field hat, canvas
 * coat, work gloves and waxed boots, all new. Dry and clean first; then a storm with the outfit soaked and the boots
 * muddy (the model's state is set directly: soaking takes ~40 s and mud ~80 m of walking, see tests/gfx-gear-weather):
 * the coat turns darker, the boots darker and browner than the coat changes, the hat is not muddy. Back to dry: the
 * looks return. ?gearweather=0 leaves the outfit as GFX-16 tints it. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number }; // eslint-disable-line @typescript-eslint/no-explicit-any
type GW = { applied: Record<string, { key: string; color: number }>; weather?: { wet: number; low: number; mud: number; ground: number } };
const KIT = { head: 'field_hat', chest: 'canvas_coat', hands: 'work_gloves', feet: 'waxed_boots' } as const;

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(async (kit) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const a of st.animals ?? []) if (Math.hypot(a.x - p.x, a.z - p.z) < 14) { a.x = p.x + 30; a.z = p.z + 30; }
    st.hotbar[st.hotbarIndex] = null;
    st.inventory = st.inventory.filter((r: { uid?: string; g?: number }) => r.uid !== undefined || r.g !== undefined);
    const { heldMax } = await import('/src/actors/held-look-model.ts');
    st.equipment = { ...(st.equipment ?? {}), ...kit };
    st.equipQ = st.equipQ ?? {};
    for (const [slot, id] of Object.entries(kit)) st.equipQ[slot] = { g: 1, dur: heldMax(id, 1), uid: `e2e-${slot}` };
  }, KIT);
  await o.page.waitForTimeout(900);
  return o;
}
const read = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const G = (window as unknown as { __tfGearWear?: GW }).__tfGearWear;
    return G ? (JSON.parse(JSON.stringify(G.applied)) as GW['applied']) : null;
  });
const soak = (page: import('@playwright/test').Page, weather: string, v: { wet: number; low: number; mud: number; ground: number }) =>
  page.evaluate(([weather, v]) => {
    (window as unknown as { __tf: TF }).__tf.state.weather = weather;
    Object.assign((window as unknown as { __tfGearWear: GW }).__tfGearWear.weather!, v);
  }, [weather, v] as const);
const shot = async (page: import('@playwright/test').Page, name: string) => {
  await heroFront(page, 1.7, 1.45, 1.05, 1.3);
  await cleanUi(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: `docs/shots/${name}.png` });
};
const sum = (h: number) => ((h >> 16) & 255) + ((h >> 8) & 255) + (h & 255);
const rb = (h: number) => ((h >> 16) & 255) - (h & 255); // red minus blue: browner = larger

test('GFX-48: rain soaks the outfit, mud dirties the boots, both go away', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const dry = (await read(page))!;
  await shot(page, 'gfx48-gear-dry');
  await soak(page, 'storm', { wet: 1, low: 1, mud: 1, ground: 1 });
  await page.waitForTimeout(1200);
  const wet = (await read(page))!;
  await shot(page, 'gfx48-gear-wet-muddy');
  // soaked: darker coat; boots darker and muddier; the hat gets wet but no mud (its key's second digit stays 0)
  expect(sum(wet.chest!.color)).toBeLessThan(sum(dry.chest!.color) - 40);
  expect(sum(wet.feet!.color)).toBeLessThan(sum(dry.feet!.color));
  expect(wet.head!.key.endsWith('40')).toBe(true);
  expect(wet.feet!.key.endsWith('44')).toBe(true);
  expect(rb(wet.feet!.color)).toBeGreaterThanOrEqual(rb(dry.feet!.color) - 8);
  // dried and cleaned: the GFX-16 look is back exactly
  await soak(page, 'clear', { wet: 0, low: 0, mud: 0, ground: 0 });
  await page.waitForTimeout(1200);
  const back = (await read(page))!;
  expect(back.chest!.color).toBe(dry.chest!.color);
  expect(back.feet!.color).toBe(dry.feet!.color);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&gearweather=0');
  await soak(off.page, 'storm', { wet: 1, low: 1, mud: 1, ground: 1 });
  await off.page.waitForTimeout(1200);
  const plain = (await read(off.page))!;
  await off.browser.close();
  expect(plain.chest!.color).toBe(dry.chest!.color);
});

test('GFX-49: by a campfire the soaked outfit dries fast and steams', async () => {
  test.setTimeout(180_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await soak(page, 'clear', { wet: 1, low: 1, mud: 1, ground: 0 });
  await page.waitForTimeout(800);
  const far = await page.evaluate(() => {
    const G = (window as unknown as { __tfGearWear: GW & { nearFire: boolean; puffs: number } }).__tfGearWear;
    return { near: G.nearFire, puffs: G.puffs };
  });
  expect(far.near).toBe(false);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    const p = st.player.position;
    const x = p.x + 1.6, z = p.z + 0.4;
    st.builds.push({ uid: 'e2e-fire', id: 'campfire', mat: 'stone', x, y: tf.heightAt(x, z), z, rot: 0 });
  });
  await page.waitForTimeout(5000);
  const w = await page.evaluate(() => {
    const G = (window as unknown as { __tfGearWear: GW & { nearFire: boolean; puffs: number } }).__tfGearWear;
    return { near: G.nearFire, puffs: G.puffs, wet: G.weather!.wet, mud: G.weather!.mud };
  });
  expect(w.near).toBe(true);
  expect(w.puffs - far.puffs).toBeGreaterThan(6); // ~3 puffs/s while soaked
  expect(w.wet).toBeLessThan(0.94); // 6x faster: ~0.1 in 5 s (away from a fire it would be ~0.017)
  await shot(page, 'gfx49-gear-steam-by-fire');
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-51: snowfall above the snowline whitens hat and coat, snow packs on the boots, melts out of it', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const dry = (await read(page))!;
  // a snowstorm: the snowline pinned 12 m under the hero, so the storm falls as snow here (GFX-SNOWFALL)
  await page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfSnow: { force(y: number): void } };
    const p = w.__tf.state.player.position;
    w.__tfSnow.force(w.__tf.heightAt(p.x, p.z) - 12);
    w.__tf.state.weather = 'storm';
  });
  await page.waitForTimeout(6000);
  const early = await page.evaluate(() => {
    const g = (window as unknown as { __tfGearWear: GW & { weather: { snow: number; wet: number } } }).__tfGearWear.weather;
    return { snow: g.snow, wet: g.wet };
  });
  expect(early.snow).toBeGreaterThan(0); // it settles...
  expect(early.wet).toBeLessThan(0.02); // ...instead of soaking
  // a minute of snowfall and a walk through the drifts, at once (SwiftShader runs a few fps)
  await page.evaluate(() => Object.assign((window as unknown as { __tfGearWear: { weather: object } }).__tfGearWear.weather, { snow: 1, bootSnow: 1 }));
  await page.waitForTimeout(1200);
  const snowy = (await read(page))!;
  expect(sum(snowy.chest!.color)).toBeGreaterThan(sum(dry.chest!.color) + 120);
  expect(sum(snowy.head!.color)).toBeGreaterThan(sum(dry.head!.color) + 120);
  expect(sum(snowy.feet!.color)).toBeGreaterThan(sum(dry.feet!.color) + 120);
  await heroFront(page, -1.9, 1.0, 0.55, 0.8);
  await cleanUi(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/gfx51-gear-snow.png' });
  // out of the snow by a campfire: it melts in ~20 s; here the state is set to "melted": the snow look is gone
  await page.evaluate(() => Object.assign((window as unknown as { __tfGearWear: { weather: object } }).__tfGearWear.weather, { snow: 0, bootSnow: 0 }));
  await page.waitForTimeout(1200);
  const melted = (await read(page))!;
  expect(sum(melted.chest!.color)).toBeLessThan(sum(snowy.chest!.color) - 120);
  expect(errors).toEqual([]);
  await browser.close();
});
