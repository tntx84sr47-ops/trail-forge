import { test, expect } from '@playwright/test';
import { hideOneOffs, openPhone } from './helpers/look';

/**
 * GFX-43a one draw budget for the ITEMS decor layers, on the iPhone path (iPhone UA, ?gpu=1, 956x440). On Low quality
 * (the lite phone budget's green tier, docs/perf/W10-HIGH-DRAWS) the camp frame fits under 145 and every layer stays.
 * Then the QA knob moves the threshold to 30 on the running page, so the same camp is "too heavy": the shared budget must
 * shed the layers one at a time, at most one per 0.5 s, least useful first; the broken-bench marker (GFX-42b) is the last
 * to go, after the crate locks (GFX-40). Back at 145 they return. SwiftShader draw counts are the calls an iPhone would
 * issue; this is not an FPS claim.
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; sceneInfo(): { drawCalls: number } }; // eslint-disable-line @typescript-eslint/no-explicit-any
type G = { group: { visible: boolean } };
type DB = { level: number; setHigh(n: number): void };
type Page = import('@playwright/test').Page;

const look = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __tfDecorBudget?: DB; __tfStationBroken?: G; __tfCrateLock?: G };
  return { level: w.__tfDecorBudget?.level ?? -1, broken: !!w.__tfStationBroken?.group.visible, lock: !!w.__tfCrateLock?.group.visible, t: performance.now() / 1000 };
});
const atLevel = (page: Page, n: number, timeout: number) => page.waitForFunction((n) => (window as unknown as { __tfDecorBudget?: DB }).__tfDecorBudget?.level === n, n, { timeout });

test('GFX-43a: a light frame keeps every decor layer; a heavy one sheds them one at a time, least useful first', async () => {
  test.setTimeout(240_000);
  const { browser, page, errors } = await openPhone('?gpu=1');
  await hideOneOffs(page);
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    tf.command({ type: 'setQuality', q: 'low' });
    const x0 = st.camp.x + 12, z0 = st.camp.z + 15;
    st.builds.push({ uid: 'gfx43-bench', id: 'workbench', mat: 'wood', x: x0, y: tf.heightAt(x0, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'family', sdur: 0 });
    st.builds.push({ uid: 'gfx43-crate', id: 'crate', mat: 'wood', x: x0 + 2, y: tf.heightAt(x0 + 2, z0), z: z0, rot: Math.PI, owner: st.activeId, access: 'personal', items: [] });
    const p = st.player.position; p.x = x0 + 1; p.z = z0 - 4; p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  // Layers shed while the page loaded on High come back one per second once the Low frame stays light.
  await atLevel(page, 17, 40_000);
  const calls = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.sceneInfo().drawCalls);
  const l = await look(page);
  console.log('GFX-43a light (Low)', JSON.stringify(l), 'calls', calls);
  expect(calls).toBeLessThan(145);
  expect(l.broken && l.lock).toBe(true);

  await page.evaluate(() => (window as unknown as { __tfDecorBudget: DB }).__tfDecorBudget.setHigh(30));
  const seen: { level: number; broken: boolean; lock: boolean; t: number }[] = [];
  for (let i = 0; i < 160 && (seen.length === 0 || seen[seen.length - 1]!.level > 0); i++) {
    seen.push(await look(page));
    await page.waitForTimeout(150);
  }
  console.log('GFX-43a heavy', seen.map((s) => s.level).join(' '));
  // Down one step at a time, never faster than one per 0.5 s.
  for (let i = 1; i < seen.length; i++) {
    const drop = seen[i - 1]!.level - seen[i]!.level;
    expect(drop).toBeGreaterThanOrEqual(0);
    expect(drop).toBeLessThanOrEqual(Math.max(1, Math.ceil((seen[i]!.t - seen[i - 1]!.t) / 0.5)));
  }
  const at0 = seen.findIndex((s) => s.level === 0);
  expect(at0).toBeGreaterThan(0);
  expect(seen[at0]!.t - seen[0]!.t).toBeGreaterThan(16 * 0.5 * 0.9); // 17 sheds at ≥ 0.5 s apart
  // Priority: the crate locks go before the broken-bench marker, which is the last layer standing.
  for (const s of seen.filter((s) => s.level === 1)) expect([s.broken, s.lock]).toEqual([true, false]);
  for (const s of seen.filter((s) => s.level >= 2)) expect(s.lock).toBe(true);
  expect(seen[at0]!.broken).toBe(false);

  // Light again: they all come back (one per second after 3 s of calm).
  await page.evaluate(() => (window as unknown as { __tfDecorBudget: DB }).__tfDecorBudget.setHigh(145));
  await atLevel(page, 17, 60_000);
  expect(errors).toEqual([]);
  await browser.close();
});
