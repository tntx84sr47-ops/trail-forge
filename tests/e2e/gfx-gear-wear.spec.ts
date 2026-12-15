import { test, expect } from '@playwright/test';
import { cleanUi, heroFront, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-16 worn gear shows its wear, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero wears field hat, canvas
 * coat, work gloves and waxed boots (equipment + their equipQ instances, the ones the game wears). Conditions: new
 * (100 %), worn (20 %), broken (0 %). Checks: the gear groups are found on the hero rig, the coat's colour changes
 * new → worn → broken (fades and darkens), new == half-worn, ?gearwear=0 leaves it as built. Back three-quarter shots
 * (the hero's yaw follows the free camera).
 * SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type GW = { applied: Record<string, { key: string; metal: number; found: number; color: number }> };

const KIT = { head: 'field_hat', chest: 'canvas_coat', hands: 'work_gloves', feet: 'waxed_boots' } as const;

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
    st.hotbar[st.hotbarIndex] = null;
    // no goods in the bag: the GFX-9 back load would cover the coat
    st.inventory = st.inventory.filter((r: { uid?: string; g?: number }) => r.uid !== undefined || r.g !== undefined);
  });
  return o;
}

/** Wears the kit at `cond` of each piece's max (grade 1 = fine, so the grade trim also shows). */
const wear = (page: import('@playwright/test').Page, cond: number) =>
  page.evaluate(async ([kit, cond]) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const { heldMax } = await import('/src/actors/held-look-model.ts');
    st.equipment = { ...(st.equipment ?? {}), ...kit };
    st.equipQ = st.equipQ ?? {};
    for (const [slot, id] of Object.entries(kit)) st.equipQ[slot] = { g: 1, dur: Math.round(heldMax(id, 1) * cond), uid: `e2e-${slot}` };
  }, [KIT, cond] as const);

const read = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const G = (window as unknown as { __tfGearWear?: GW }).__tfGearWear;
    return G ? JSON.parse(JSON.stringify(G.applied)) as GW['applied'] : null;
  });

test('GFX-16: worn gear fades and darkens with its condition; ?gearwear=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const out: Record<string, GW['applied'] | null> = {};
  for (const [tag, cond] of [['new', 1], ['half', 0.5], ['worn', 0.2], ['broken', 0]] as const) {
    await wear(page, cond);
    await page.waitForTimeout(900);
    out[tag] = await read(page);
    if (tag !== 'half') {
      await heroFront(page, 1.7, 1.45, 1.05, 1.3);
      await cleanUi(page);
      await page.waitForTimeout(500);
      await page.screenshot({ path: `docs/shots/gfx16-gear-${tag}-956x440.png` });
    }
  }
  console.log(JSON.stringify(out));
  await browser.close();

  const coat = (k: string) => out[k]!.chest!;
  for (const k of ['new', 'worn', 'broken']) {
    expect(coat(k).found).toBeGreaterThanOrEqual(1);
    expect(coat(k).color).toBeGreaterThanOrEqual(0);
  }
  const sum = (h: number) => ((h >> 16) & 255) + ((h >> 8) & 255) + (h & 255);
  expect(coat('half').color).toBe(coat('new').color); // half-worn gear still looks new
  expect(coat('worn').color).not.toBe(coat('new').color);
  expect(coat('broken').color).not.toBe(coat('worn').color);
  expect(sum(coat('broken').color)).toBeLessThan(sum(coat('new').color) + 60);
  expect(out.broken!.head?.found ?? 0).toBeGreaterThanOrEqual(1);
  expect(errors).toEqual([]);

  const off = await setup('?gpu=1&gearwear=0');
  await wear(off.page, 0);
  await off.page.waitForTimeout(600);
  const none = await read(off.page);
  await off.browser.close();
  expect(none).toBeNull();
});
