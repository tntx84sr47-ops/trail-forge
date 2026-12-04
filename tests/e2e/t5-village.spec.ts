import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/** T-5 stage 4: G6 village-life extras wired in (visual only). 956x440, SwiftShader: proves wiring/state/pose, not GPU cost. */
const VP = { width: 956, height: 440 };
type Probe = { village: { sounds?: number; village: string | null; shown: number; total: number; calls: number } };

const probe = (page: Page) => page.evaluate(() => (window as unknown as { __tfWire: { probe(): Probe; errors: string[] } }).__tfWire.probe().village);

async function goTo(page: Page, id: string) {
  return page.evaluate((vid) => {
    const tf = (window as any).__tf;
    const v = tf.state.villages.find((x: any) => x.id === vid);
    if (!v) return null;
    tf.state.timeOfDay = 0.4;
    tf.state.weather = 'clear';
    tf.state.player.position.x = v.center.x + 9;
    tf.state.player.position.z = v.center.z + 9;
    return { x: v.center.x, z: v.center.z, tier: v.tier };
  }, id);
}

test('T5-village: extras appear in the nearest village, pose moves, none away from it, no errors', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  expect((await probe(page)).village).toBeNull();
  const ids = await page.evaluate(() => (window as any).__tf.state.villages.map((v: any) => v.id));
  const id = ['meadow', 'forest', 'lakeside', 'ridge'].find((x) => ids.includes(x))!;
  expect(id).toBeTruthy();
  expect(await goTo(page, id)).not.toBeNull();
  await expect.poll(async () => (await probe(page)).shown, { timeout: 60_000, intervals: [500] }).toBeGreaterThanOrEqual(2);
  const p = await probe(page);
  expect(p.village).toBe(id);
  expect(p.total).toBeGreaterThanOrEqual(6);
  expect(p.calls, 'budgeted cost of the visible extras').toBeLessThanOrEqual(36);
  const cost = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const g = tf.scene.children.find((c: any) => c.name === 'g6-village-life');
    const on = tf.sceneInfo();
    g.visible = false;
    const off = tf.sceneInfo();
    g.visible = true;
    return { on: on.drawCalls as number, off: off.drawCalls as number, tris: (on.triangles - off.triangles) as number };
  });
  expect(cost.on - cost.off, 'measured draw calls of the extras (SwiftShader scene toggle)').toBeLessThanOrEqual(40);
  expect(cost.on, 'whole frame stays inside the 150-call budget').toBeLessThanOrEqual(150);
  expect(cost.tris).toBeLessThan(20_000);
  const sigs = new Set<number>();
  for (let i = 0; i < 6; i++) {
    sigs.add(Math.round((await probe(page)).sig * 1000));
    await page.waitForTimeout(350);
  }
  expect(sigs.size, 'job motion changes the joints over time').toBeGreaterThan(2);
  await expect.poll(async () => (await probe(page)).sounds ?? 0, { timeout: 30_000, intervals: [500] }, ).toBeGreaterThan(0);
  const near = (await probe(page)).at[0]!;
  await page.evaluate(([x, z]) => {
    const tf = (window as any).__tf;
    tf.state.quests.scenes.length = 0;
    tf.state.player.position.x = x! + 4;
    tf.state.player.position.z = z! + 4;
    tf.command({ type: 'look', yaw: Math.atan2(-1, -1) + Math.PI, pitch: -0.12 });
    document.getElementById('ui-root')!.style.visibility = 'hidden';
  }, [near.x, near.z]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `docs/shots/t5-village-${id}-956x440.png` });
  await page.evaluate(() => { (window as any).__tf.state.player.position.x += 400; });
  await expect.poll(async () => (await probe(page)).village, { timeout: 15_000 }).toBeNull();
  expect(await page.evaluate(() => (window as any).__tfWire.errors)).toEqual([]);
  await browser.close();
});
