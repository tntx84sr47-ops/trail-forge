import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-53 «the tool in your hand in the weather» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero holds a
 * fresh axe. Real cold air (the snowline pinned just above the hero) starts rime on it by itself; then the gear-weather
 * state is set directly (soaking / frosting take a minute or more of game time; SwiftShader runs a few fps): soaked → the
 * key carries the wetness and the steel stays steel; hard rime → the steel goes pale; by a fire the rime is gone in
 * seconds. Close-up shots dry and frosted. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HL = { key: string; metal: number; where(): { x: number; y: number; z: number } | null };

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.45;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const a of st.animals ?? []) if (Math.hypot(a.x - p.x, a.z - p.z) < 14) { a.x = p.x + 30; a.z = p.z + 30; }
    const slot = st.hotbar.indexOf('axe');
    tf.command({ type: 'hotbar', slot: slot >= 0 ? slot : 0 });
  });
  return o;
}

/** The equipped axe instance (eq 1, the one the game wears) at grade g and `cond` of its max. */
const axe = (page: import('@playwright/test').Page, g: number, cond: number) =>
  page.evaluate(async ([g, cond]) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const { heldMax } = await import('/src/actors/held-look-model.ts');
    const max = heldMax('axe', g);
    st.inventory = st.inventory.filter((r: { id: string }) => r.id !== 'axe');
    st.inventory.push({ id: 'axe', qty: 1, uid: `e2e-axe-${g}-${cond}`, g, dur: Math.round(max * cond), eq: 1 });
    return { max, held: st.hotbar[st.hotbarIndex] };
  }, [g, cond] as const);

/** Close-up of the axe in the hero's hand, from the front-right. */
const closeUp = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const w = (window as unknown as { __tfHeldLook: HL }).__tfHeldLook.where();
    const st = tf.state;
    if (!w) return false;
    const y = st.player.yaw ?? 0;
    const fx = Math.sin(y), fz = Math.cos(y);
    tf.camAt([w.x + fx * 0.7 + fz * 0.75, w.y + 0.3, w.z + fz * 0.7 - fx * 0.75], [w.x, w.y - 0.08, w.z]);
    return true;
  });

const read = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const H = (window as unknown as { __tfHeldLook?: HL }).__tfHeldLook;
    return H ? { key: H.key, metal: H.metal } : null;
  });

type GW = { weather: { wet: number; snow: number; rime: number; low: number } };
const setW = (page: import('@playwright/test').Page, v: Partial<GW['weather']>) =>
  page.evaluate((v) => Object.assign((window as unknown as { __tfGearWear: GW }).__tfGearWear.weather, v), v);
const sum = (h: number) => ((h >> 16) & 255) + ((h >> 8) & 255) + (h & 255);

test('GFX-53: the held axe gets wet, snowy and frosted with the weather; the fire melts the rime', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  await axe(page, 0, 1);
  await page.waitForTimeout(700);
  const dry = (await read(page))!;
  expect(dry.key.endsWith('|00')).toBe(true);
  await closeUp(page);
  await cleanUi(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/gfx53-axe-dry.png' });
  // real hard cold: the snowline pinned 5 m above the hero, a clear frosty night → rime starts growing by itself
  await page.evaluate(() => {
    const w = window as unknown as { __tf: TF; __tfSnow: { force(y: number): void } };
    const st = w.__tf.state, p = st.player.position;
    w.__tfSnow.force(w.__tf.heightAt(p.x, p.z) + 5);
    st.timeOfDay = 0.02;
  });
  await page.waitForTimeout(5000);
  const grown = await page.evaluate(() => (window as unknown as { __tfGearWear: GW }).__tfGearWear.weather.rime);
  expect(grown).toBeGreaterThan(0);
  // back to day light for the look checks; the state set directly
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.timeOfDay = 0.45; });
  await setW(page, { wet: 1, rime: 0, snow: 0 });
  await page.waitForTimeout(700);
  const wet = (await read(page))!;
  expect(wet.key.includes('|40')).toBe(true);
  await setW(page, { wet: 0, rime: 1, snow: 0 });
  await page.waitForTimeout(700);
  const frost = (await read(page))!;
  expect(frost.key.endsWith('r4')).toBe(true);
  expect(sum(frost.metal)).toBeGreaterThan(sum(dry.metal) + 40); // pale hoar frost on the steel
  await closeUp(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/gfx53-axe-rime.png' });
  // a campfire next to the hero: the rime melts in ~10 s of game time
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state, p = st.player.position;
    const x = p.x + 1.4, z = p.z + 0.6;
    st.builds.push({ uid: 'e2e-fire', id: 'campfire', mat: 'stone', x, y: tf.heightAt(x, z), z, rot: 0 });
  });
  await page.waitForTimeout(6000);
  const melting = await page.evaluate(() => (window as unknown as { __tfGearWear: GW }).__tfGearWear.weather.rime);
  expect(melting).toBeLessThan(0.9);
  expect(errors).toEqual([]);
  await browser.close();
});
