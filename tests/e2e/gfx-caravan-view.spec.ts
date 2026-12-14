import { test, expect } from '@playwright/test';
import { cleanUi, openPhone } from './helpers/look';

/**
 * GFX-13 village caravans walk the world, at 956x440 on the iPhone path (iPhone UA, ?gpu=1). A caravan is put into
 * `state.caravans` next to the hero (the village sim then walks it to its target village, as its own caravans): a pack
 * horse with the cargo strapped on (GFX-12) led by a villager on a rope; a camp caravan is a porter carrying the goods.
 * Checks: drawn, moving with the sim, leader ahead of the horse, load pieces, ?caravans=0 draws nothing, no WebGL errors.
 * Shots: pack horse caravan, porter. SwiftShader renders it: not an iPhone FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(e: number[] | null, a?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Shown = { id: string; horse: boolean; cargo: string | null; x: number; y: number; z: number; lx: number; lz: number };

async function setup(query: string) {
  const o = await openPhone(query);
  await o.page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    const p = st.player.position;
    // the camp's open yard (the GFX-9 spot at 243,-195 stands in cattails that hide a caravan)
    p.x = st.camp.x + 9; p.z = st.camp.z - 9; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  // shots only: the one-off toasts of the teleport (courier rank, signpost) would cover the caravan
  await o.page.addStyleTag({ content: '#toast,#toastStack,.toast-item{display:none!important}' });
  return o;
}

/** A caravan 7 m from the hero, heading for the farthest village (so it keeps walking during the test). */
const launch = (page: import('@playwright/test').Page, id: string, horse: boolean, cargo: Record<string, number>) =>
  page.evaluate(([id, horse, cargo]) => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    const p = st.player.position;
    const vs = [...st.villages].sort((a: any, b: any) => Math.hypot(b.center.x - p.x, b.center.z - p.z) - Math.hypot(a.center.x - p.x, a.center.z - p.z)); // eslint-disable-line @typescript-eslint/no-explicit-any
    const to = vs[0], from = vs[vs.length - 1];
    const x = p.x + 5, z = p.z + 5;
    st.caravans = st.caravans.filter((c: { id: string }) => !c.id.startsWith('e2e'));
    st.caravans.push({ id, fromId: from.id, toId: to.id, x, z, yaw: Math.atan2(to.center.x - x, to.center.z - z), cargo, progress: 0.1, members: [], horse });
    return { to: to.id, from: from.id };
  }, [id, horse, cargo] as const);

const shown = (page: import('@playwright/test').Page, id: string) =>
  page.evaluate((id) => {
    const V = (window as unknown as { __tfCaravans: { shown: Shown[] } }).__tfCaravans;
    const L = (window as unknown as { __tfHorseLoad?: { pieces: Record<string, number> } }).__tfHorseLoad;
    const c = (window as unknown as { __tf: TF }).__tf.state.caravans.find((x: { id: string }) => x.id === id);
    return { s: V.shown.find((x) => x.id === id) ?? null, load: L?.pieces[`cvh-${id}`] ?? 0, yaw: c?.yaw ?? 0, x: c?.x, z: c?.z };
  }, id);

/** Front-quarter view of the walking caravan: from ahead and to the side, aimed between leader and horse. */
const frame = (page: import('@playwright/test').Page, id: string, dist = 6.5) =>
  page.evaluate(([id, dist]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const c = tf.state.caravans.find((x: { id: string }) => x.id === id);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const y = tf.heightAt(c.x, c.z);
    const ax = c.x + fx * 0.9, az = c.z + fz * 0.9;
    tf.camAt([ax + fx * dist * 0.75 + fz * dist * 0.66, y + 3.2, az + fz * dist * 0.75 - fx * dist * 0.66], [ax, y + 1.1, az]);
  }, [id, dist] as const);

test('GFX-13: village caravans are drawn and walk with the sim; pack horse led on a rope; porter; ?caravans=0 off', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await setup('?gpu=1');

  await launch(page, 'e2e-h', true, { wood: 14 });
  await page.waitForTimeout(400);
  const a = await shown(page, 'e2e-h');
  await page.waitForTimeout(1500);
  const b = await shown(page, 'e2e-h');
  await frame(page, 'e2e-h', 5);
  await cleanUi(page);
  await page.waitForTimeout(500);
  await cleanUi(page);
  await page.screenshot({ path: 'docs/shots/gfx13-caravan-horse-956x440.png' });

  await launch(page, 'e2e-p', false, { stone: 10 });
  await page.waitForTimeout(1200);
  const pr = await shown(page, 'e2e-p');
  await frame(page, 'e2e-p', 4.2);
  await cleanUi(page);
  await page.waitForTimeout(500);
  await cleanUi(page);
  await page.screenshot({ path: 'docs/shots/gfx13-caravan-porter-956x440.png' });
  const gone = await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.caravans = st.caravans.filter((c: { id: string }) => !c.id.startsWith('e2e'));
  });
  void gone;
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => (window as unknown as { __tfCaravans: { shown: Shown[] } }).__tfCaravans.shown.filter((s) => s.id.startsWith('e2e')).length);
  console.log(JSON.stringify({ a, b, pr, after }));
  await browser.close();

  expect(a.s?.horse).toBe(true);
  expect(b.s?.horse).toBe(true);
  // it walks with the sim (3.2 m/s of sim time; SwiftShader frames cap dt, so only "it moves" is asserted)
  expect(Math.hypot((b.x ?? 0) - (a.x ?? 0), (b.z ?? 0) - (a.z ?? 0))).toBeGreaterThan(0.3);
  // the leader walks ahead of the horse
  const ahead = (b.s!.lx - b.s!.x) * Math.sin(b.yaw) + (b.s!.lz - b.s!.z) * Math.cos(b.yaw);
  expect(ahead).toBeGreaterThan(1.5);
  expect(b.load).toBeGreaterThanOrEqual(3);
  expect(pr.s?.horse).toBe(false);
  expect(pr.s?.cargo).toBe('stone');
  expect(after).toBe(0);
  expect(errors).toEqual([]);

  const off = await setup('?gpu=1&caravans=0');
  await launch(off.page, 'e2e-h', true, { wood: 14 });
  await off.page.waitForTimeout(600);
  const none = await off.page.evaluate(() => (window as unknown as { __tfCaravans?: unknown }).__tfCaravans === undefined);
  await off.browser.close();
  expect(none).toBe(true);
});
