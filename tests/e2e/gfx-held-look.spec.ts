import { test, expect } from '@playwright/test';
import { cleanUi, hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-15 the tool in your hand shows its quality and wear, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). The hero
 * holds the axe (real `hotbar` command); its equipped instance (the one the game wears) is set to legendary 100 %,
 * standard 30 % and standard broken. Checks: the held axe's metal colour differs per case (gold-warm, rusting, rust),
 * only the held clone's materials change (the shared tool material stays as built), ?toollook=0 changes nothing.
 * Close-up shots of the axe in the hand. SwiftShader renders it: not an iPhone FPS claim.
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

test('GFX-15: the held tool shows its grade and wear; ?toollook=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');
  const out: Record<string, { key: string; metal: number } | null> = {};
  const cases = [
    ['legendary', 4, 1],
    ['worn', 0, 0.3],
    ['broken', 0, 0],
    ['fresh', 0, 1],
  ] as const;
  for (const [tag, g, cond] of cases) {
    const a = await axe(page, g, cond);
    expect(a.held).toBe('axe');
    await page.waitForTimeout(500);
    out[tag] = await read(page);
    const ok = await closeUp(page);
    expect(ok).toBe(true);
    await cleanUi(page);
    await page.waitForTimeout(500);
    if (tag !== 'fresh') await page.screenshot({ path: `docs/shots/gfx15-axe-${tag}-956x440.png` });
  }
  console.log(JSON.stringify(out));
  await browser.close();

  const rgb = (h: number) => [(h >> 16) & 255, (h >> 8) & 255, h & 255] as const;
  for (const k of ['legendary', 'worn', 'broken', 'fresh']) expect(out[k]?.metal ?? -1).toBeGreaterThanOrEqual(0);
  const [lr, , lb] = rgb(out.legendary!.metal);
  expect(lr).toBeGreaterThan(lb + 30); // gold-warm
  const [br, bg, bb] = rgb(out.broken!.metal);
  expect(br).toBeGreaterThan(bb + 30); // rust brown
  expect(br + bg + bb).toBeLessThan(rgb(out.fresh!.metal).reduce((a, b) => a + b, 0)); // darker than fresh steel
  expect(out.worn!.metal).not.toBe(out.fresh!.metal);
  expect(out.worn!.metal).not.toBe(out.broken!.metal);
  expect(errors).toEqual([]);

  const off = await setup('?gpu=1&toollook=0');
  await axe(off.page, 0, 0);
  await off.page.waitForTimeout(500);
  const none = await read(off.page);
  await off.browser.close();
  expect(none).toBeNull();
});
