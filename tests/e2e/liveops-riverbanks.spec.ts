import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-RIVERBANKS at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * the Ridge run's rapids (the densest boulder cluster, foam and wakes), a boulder in the quiet river, and a gravel bar,
 * each from the bank; the rapids also without the layer on the same page; Low draws nothing; ?riverbanks=0 adds nothing.
 * SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type B = { river: string; x: number; z: number; surface: number; r: number; flow: number; foam: number };
type G = { river: string; x: number; z: number; surface: number; flow: number; len: number; wide: number };
type K = { river: string; kind: 'rush' | 'bankstone' | 'snag'; x: number; z: number; surface: number; yaw: number; s: number };
type RB = { on: boolean; reach: number; hidden: boolean; boulders: B[]; bars: G[]; banks: K[]; shown: { boulder: number; bar: number; rush: number; bankstone: number; snag: number } };

async function open(query: string) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.waitForTimeout(2500);
  return { browser, page, errors };
}

/** From the bank beside (x, z), looking across and a little upstream at it (flow = downstream yaw). */
const look = (page: import('@playwright/test').Page, x: number, z: number, flow: number, side: number, back: number, quality = 'high') =>
  page.evaluate(([px, pz, fl, sd, bk, q]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q });
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    const tx = Math.sin(fl as number), tz = Math.cos(fl as number);
    // to the right bank (sd m across) and downstream (bk m), so the wakes run toward the camera
    const ex = (px as number) + tz * (sd as number) + tx * (bk as number), ez = (pz as number) - tx * (sd as number) + tz * (bk as number);
    const p = tf.state.player.position;
    p.x = ex + tz * 20; p.z = ez - tx * 20; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.6, ez], [px as number, tf.heightAt(px as number, pz as number) + 0.2, pz as number]);
  }, [x, z, flow, side, back, quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfRiverbanks: RB }).__tfRiverbanks)) as RB);

test('GFX-RIVERBANKS R1: boulders with foam and wakes, gravel bars', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  expect(all.boulders.length).toBeGreaterThan(80);
  const ridge = all.boulders.filter((b) => b.river === 'ridge_run');
  const quiet = all.boulders.filter((b) => b.river !== 'ridge_run');
  expect(ridge.length).toBeGreaterThan(quiet.length); // the mountain stream is the rocky one
  // the rapids: the ridge boulder with most others within 12 m
  const near = (b: B) => ridge.filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < 12).length;
  const rapid = [...ridge].sort((a, b) => near(b) - near(a))[0]!;
  await look(page, rapid.x, rapid.z, rapid.flow, 7, 6);
  await page.waitForTimeout(4500);
  const s1 = await info(page);
  expect(s1.reach).toBe(110);
  expect(s1.shown.boulder).toBeGreaterThan(2);
  await page.screenshot({ path: 'docs/shots/liveops-riverbanks-rapids-956x440.png' });
  await page.evaluate(() => { (window as unknown as { __tfRiverbanks: RB }).__tfRiverbanks.hidden = true; });
  await look(page, rapid.x + 0.01, rapid.z, rapid.flow, 7, 6);
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/shots/liveops-riverbanks-rapids-off-956x440.png' });
  await page.evaluate(() => { (window as unknown as { __tfRiverbanks: RB }).__tfRiverbanks.hidden = false; });
  const calm = quiet.sort((a, b) => a.foam - b.foam)[0]!;
  await look(page, calm.x, calm.z, calm.flow, 5, 4);
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/liveops-riverbanks-calm-956x440.png' });
  expect(all.bars.length).toBeGreaterThan(2);
  const bar = [...all.bars].sort((a, b) => b.len - a.len)[0]!;
  await look(page, bar.x, bar.z, bar.flow, -7, 7);
  await page.waitForTimeout(3500);
  expect((await info(page)).shown.bar).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-riverbanks-gravel-bar-956x440.png' });
  await look(page, calm.x, calm.z, calm.flow, 5, 4, 'low');
  await page.waitForTimeout(700);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&riverbanks=0');
  expect(await off.page.evaluate(() => !!(window as unknown as { __tfRiverbanks?: unknown }).__tfRiverbanks)).toBe(false);
  await off.browser.close();
});

/** The flow direction at a bank thing from its neighbours of the same river (sorted along the bank by the generator). */
function bankDir(all: K[], t: K) {
  const same = all.filter((o) => o.river === t.river && o !== t && Math.hypot(o.x - t.x, o.z - t.z) < 25);
  const far = same.sort((a, b) => Math.hypot(b.x - t.x, b.z - t.z) - Math.hypot(a.x - t.x, a.z - t.z))[0];
  return far ? Math.atan2(far.x - t.x, far.z - t.z) : t.yaw;
}

test('GFX-RIVERBANKS R2: rushes, bank stones and driftwood snags', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  const rushes = all.banks.filter((t) => t.kind === 'rush');
  const stones = all.banks.filter((t) => t.kind === 'bankstone');
  const snags = all.banks.filter((t) => t.kind === 'snag');
  expect(rushes.length).toBeGreaterThan(50);
  expect(stones.length).toBeGreaterThan(20);
  expect(snags.length).toBeGreaterThan(0);
  const dense = (xs: K[]) => [...xs].sort((a, b) => xs.filter((o) => Math.hypot(o.x - b.x, o.z - b.z) < 10).length - xs.filter((o) => Math.hypot(o.x - a.x, o.z - a.z) < 10).length)[0]!;
  const shots: [K, string, keyof RB['shown']][] = [[dense(rushes), 'rushes', 'rush'], [dense(stones.filter((t) => t.river === 'ridge_run')), 'bank-stones', 'bankstone'], [snags[0]!, 'snag', 'snag']];
  for (const [t, name, kind] of shots) {
    const dir = bankDir(all.banks, t);
    // pick the dry side of the bank line: the side whose ground is higher
    const side = await page.evaluate(([x, z, d]) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const nx = Math.cos(d as number), nz = -Math.sin(d as number);
      return tf.heightAt((x as number) + nx * 6, (z as number) + nz * 6) > tf.heightAt((x as number) - nx * 6, (z as number) - nz * 6) ? 1 : -1;
    }, [t.x, t.z, dir] as const);
    await look(page, t.x, t.z, dir, 4 * side, 7);
    await page.waitForTimeout(3500);
    expect((await info(page)).shown[kind]).toBeGreaterThan(0);
    await page.screenshot({ path: `docs/shots/liveops-riverbanks-${name}-956x440.png` });
  }
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-RIVERBANKS R3: shingle, stones and driftwood on the lake shore', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const all = await info(page);
  const bars = all.bars.filter((b) => b.river === 'lake');
  const drift = all.banks.filter((t) => t.river === 'lake' && t.kind === 'snag');
  expect(bars.length).toBeGreaterThan(3);
  expect(all.banks.filter((t) => t.river === 'lake' && t.kind === 'bankstone').length).toBeGreaterThan(15);
  expect(drift.length).toBeGreaterThan(2);
  // the shingle patch with a driftwood log nearest to it
  const d = (b: G) => Math.min(...drift.map((t) => Math.hypot(t.x - b.x, t.z - b.z)));
  const bar = [...bars].sort((a, b) => d(a) - d(b))[0]!;
  const side = await page.evaluate(([x, z, f]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const nx = Math.cos(f as number), nz = -Math.sin(f as number);
    return tf.heightAt((x as number) + nx * 6, (z as number) + nz * 6) > tf.heightAt((x as number) - nx * 6, (z as number) - nz * 6) ? 1 : -1;
  }, [bar.x, bar.z, bar.flow] as const);
  await look(page, bar.x, bar.z, bar.flow, 5 * side, 9);
  await page.waitForTimeout(3500);
  const s = await info(page);
  expect(s.shown.bar).toBeGreaterThan(0);
  expect(s.shown.bankstone + s.shown.snag).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/liveops-riverbanks-lake-shore-956x440.png' });
  expect(errors).toEqual([]);
  await browser.close();
});
