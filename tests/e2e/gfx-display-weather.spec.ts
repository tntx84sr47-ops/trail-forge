import { test, expect, type Page } from '@playwright/test';
import { hideOneOffs, cleanUi, openPhone } from './helpers/look';

/**
 * GFX-55 «the rack and the armour stand in the weather» at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A built crate
 * on open ground holds a set of worn gear and an axe (real containerPut by UID), so the GFX-38 dummy and the GFX-37 rack
 * stand beside it. A real storm starts soaking both by itself; the spot weather is then set directly (soaking / snowing
 * take a minute or more of game time; SwiftShader runs a few fps) and the materials are read back: the vest darker when
 * wet, whiter when snowed over, the axe paler with rime. A roof piece built over the crate keeps a new storm off both.
 * Shots dry / wet / snowed over. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type SW = { w: { wet: number; snow: number; rime: number } | null; key: string; metal: number };
type GS = { crate: string | null; at3: { x: number; z: number; ry: number } | null; count(): number; forced: boolean | null; weather: SW; group: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HR = { at3: { x: number; z: number; ry: number } | null; count(): number; forced: boolean | null; weather: SW };
const UID = 'gfx55-crate';
const TOOLS = [
  { id: 'cloth_hat', uid: 'gfx55-hat', qty: 1, g: 1 },
  { id: 'hide_vest', uid: 'gfx55-vest', qty: 1, g: 2 },
  { id: 'hide_pants', uid: 'gfx55-pants', qty: 1 },
  { id: 'trail_boots', uid: 'gfx55-boots', qty: 1 },
  { id: 'axe', uid: 'gfx55-axe', qty: 1, g: 2 },
];

async function setup(query: string) {
  const o = await openPhone(query);
  await hideOneOffs(o.page);
  const at = await o.page.evaluate(({ uid, tools }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15; // open ground (GFX-31 probe)
    st.builds = st.builds.filter((b: { id: string; x: number; z: number }) => !((b.id === 'campfire' || b.id === 'furnace' || b.id === 'roof') && Math.hypot(b.x - x0, b.z - z0) < 8));
    st.builds.push({ uid, id: 'crate', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: 0, owner: st.activeId, access: 'family', store: { slots: [] } });
    const p = st.player.position;
    p.x = x0 + 0.6; p.z = z0 + 1.2; p.y = tf.heightAt(p.x, p.z) + 0.1;
    for (const c of Object.values(st.companions ?? {}) as { x: number; z: number }[]) { c.x = x0 + 25; c.z = z0 + 25; }
    if (st.companion) { st.companion.x = x0 + 24; st.companion.z = z0 + 26; }
    for (const h of (st.horses ?? []) as { x?: number; z?: number; position?: { x: number; z: number } }[]) { const q = h.position ?? h; q.x = x0 - 22; q.z = z0 + 20; }
    for (const t of tools) st.inventory.push({ ...t });
    (window as unknown as { __tfHomeRack: HR }).__tfHomeRack.forced = true; // over the decor budget on SwiftShader
    (window as unknown as { __tfGearStand: GS }).__tfGearStand.forced = true;
    for (const t of tools) tf.command({ type: 'containerPut', uid, item: t.id, qty: 1, itemUid: t.uid, txId: `gfx55-put-${t.uid}` });
    return { x0, z0 };
  }, { uid: UID, tools: TOOLS });
  await o.page.waitForFunction(() => (window as unknown as { __tfGearStand: GS }).__tfGearStand.count() === 4 && (window as unknown as { __tfHomeRack: HR }).__tfHomeRack.count() === 1, null, { timeout: 15_000 });
  await o.page.waitForTimeout(800);
  return { ...o, ...at };
}

/** Vest colour on the dummy, axe metal on the rack, and both spot weathers. */
const read = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as { __tfGearStand: GS }).__tfGearStand;
  const r = (window as unknown as { __tfHomeRack: HR }).__tfHomeRack;
  let vest = -1;
  g.group.traverse((o: any) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    if (vest >= 0 || o.name !== 'gear:hide_vest') return;
    o.traverse((m: any) => { if (vest < 0 && m.isMesh && m.material?.metalness < 0.4) vest = m.material.color.getHex(); }); // eslint-disable-line @typescript-eslint/no-explicit-any
  });
  return { vest, axe: r.weather.metal, stand: { ...g.weather.w! }, rack: { ...r.weather.w! }, keys: [g.weather.key, r.weather.key] };
});
const setW = (page: Page, v: Record<string, number>) => page.evaluate((v) => {
  for (const k of ['__tfGearStand', '__tfHomeRack']) Object.assign((window as unknown as Record<string, { weather: SW }>)[k]!.weather.w!, v);
}, v);
const sum = (h: number) => ((h >> 16) & 255) + ((h >> 8) & 255) + (h & 255);
const shot = async (page: Page, name: string) => {
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const at = (window as unknown as { __tfGearStand: GS }).__tfGearStand.at3!;
    const p = tf.state.player.position; p.x = at.x - 9; p.z = at.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1; // the hero out of the frame
    const fx = Math.sin(at.ry), fz = Math.cos(at.ry); // the dummy's front
    const ex = at.x + fx * 2.3 + fz * 0.8, ez = at.z + fz * 2.3 - fx * 0.8;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [at.x - fz * 0.45, tf.heightAt(at.x, at.z) + 1.2, at.z + fx * 0.45]);
  });
  await cleanUi(page);
  await page.evaluate(() => { const e = document.getElementById('tf-hero-plate'); if (e) e.style.display = 'none'; });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `docs/shots/${name}.png` });
};

test('GFX-55: the armour stand and the tool rack get wet, snowed over and rimed; a roof keeps the storm off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors, x0, z0 } = await setup('?gpu=1');
  const dry = await read(page);
  expect(dry.stand.wet).toBe(0);
  await shot(page, 'gfx55-stand-dry');
  // a real storm: both start soaking by themselves
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'storm'; });
  await page.waitForTimeout(4000);
  const soaking = await read(page);
  expect(soaking.stand.wet).toBeGreaterThan(0);
  expect(soaking.rack.wet).toBeGreaterThan(0);
  await page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'clear'; });
  await setW(page, { wet: 1, snow: 0, rime: 0 });
  await page.waitForTimeout(900);
  const wet = await read(page);
  expect(sum(wet.vest)).toBeLessThan(sum(dry.vest));
  await shot(page, 'gfx55-stand-wet');
  await setW(page, { wet: 0, snow: 1, rime: 0 });
  await page.waitForTimeout(900);
  const snow = await read(page);
  expect(sum(snow.vest)).toBeGreaterThan(sum(dry.vest));
  await shot(page, 'gfx55-stand-snowed');
  await setW(page, { wet: 0, snow: 0, rime: 1 });
  await page.waitForTimeout(900);
  expect(sum((await read(page)).axe)).toBeGreaterThan(sum(dry.axe));
  // a roof over the crate: a new storm does not reach the dummy or the rack
  await setW(page, { wet: 0, snow: 0, rime: 0 });
  await page.evaluate(({ x0, z0 }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.builds.push({ uid: 'gfx55-roof', id: 'roof', mat: 'wood', x: x0, y: tf.heightAt(x0, z0) + 2.6, z: z0, rot: 0, owner: st.activeId });
    st.weather = 'storm';
  }, { x0, z0 });
  await page.waitForTimeout(4000);
  const roofed = await read(page);
  expect(roofed.stand.wet).toBe(0);
  expect(roofed.rack.wet).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await setup('?gpu=1&dropweather=0');
  await off.page.evaluate(() => { (window as unknown as { __tf: TF }).__tf.state.weather = 'storm'; });
  await off.page.waitForTimeout(2500);
  expect(await off.page.evaluate(() => (window as unknown as { __tfGearStand: GS }).__tfGearStand.weather.w)).toBeNull();
  expect(off.errors).toEqual([]);
  await off.browser.close();
});
