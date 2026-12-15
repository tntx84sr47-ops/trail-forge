import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-WOODFLOOR at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * the floor of the Old pinewood, of the lake wood and of the ridge woods, each from a walker's eye, with the floor and
 * (pinewood) without it on the same page; ≤ 7 draws (one per kind), nothing on Low graphics, ?woodfloor=0 adds nothing.
 * SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type WF = { on: boolean; reach: number; items: number; byKind: Record<string, number>; hidden: boolean; find(r: string, x: number, z: number, rr: number): { x: number; z: number; d: number } | null };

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

/** Stand in the densest wood of `region` near (x, z), the hero ahead of the camera, looking down the slope of the floor. */
const look = (page: import('@playwright/test').Page, region: string, x: number, z: number, quality = 'high') =>
  page.evaluate(([rg, ox, oz, q]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const wf = (window as unknown as { __tfWoodFloor: WF }).__tfWoodFloor;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const s = wf.find(rg as string, ox as number, oz as number, 160)!;
    const p = tf.state.player.position;
    p.x = s.x + 30; p.z = s.z + 30; p.y = tf.heightAt(p.x, p.z) + 0.1; // the hero out of the frame
    const ex = s.x - 4, ez = s.z - 4;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [s.x + 6, tf.heightAt(s.x + 6, s.z + 6) + 0.2, s.z + 6]);
    return s;
  }, [region, x, z, quality] as const);

const info = (page: import('@playwright/test').Page) =>
  page.evaluate(() => { const w = (window as unknown as { __tfWoodFloor: WF }).__tfWoodFloor; return { reach: w.reach, items: w.items, byKind: { ...w.byKind } }; });

test('GFX-WOODFLOOR W1–W2: the forest floor under the v2 woods', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=2');
  const spots = [['forest', -317, -210, 'pinewood'], ['lake', 230, -40, 'lakewood'], ['ridge', -560, -470, 'ridge']] as const;
  for (const [region, x, z, name] of spots) {
    const s = await look(page, region, x, z);
    expect(s, region).toBeTruthy();
    expect(s.d).toBeGreaterThan(0.3);
    await page.waitForTimeout(4500);
    const i = await info(page);
    expect(i.reach).toBe(70);
    expect(i.items).toBeGreaterThan(40);
    expect(Object.keys(i.byKind).filter((k) => i.byKind[k]! > 0).length).toBeLessThanOrEqual(7);
    await page.screenshot({ path: `docs/shots/liveops-woodfloor-${name}-956x440.png` });
    if (name === 'pinewood') {
      expect(i.byKind.litter).toBeGreaterThan(3); // litter only within 45 m (FLOOR.litterReach); the session world seed varies
      expect(i.byKind.cones ?? 0).toBeGreaterThan(0);
      await page.evaluate(() => { (window as unknown as { __tfWoodFloor: WF }).__tfWoodFloor.hidden = true; });
      await page.waitForTimeout(800);
      await page.screenshot({ path: `docs/shots/liveops-woodfloor-${name}-off-956x440.png` });
      await page.evaluate(() => { (window as unknown as { __tfWoodFloor: WF }).__tfWoodFloor.hidden = false; });
    }
  }
  // W2: Medium (the phone default) keeps a lighter floor within 45 m
  await look(page, 'forest', -317, -210, 'medium');
  await page.waitForTimeout(1500);
  const med = await info(page);
  expect(med.reach).toBe(45);
  expect(med.items).toBeGreaterThan(15);
  await page.screenshot({ path: 'docs/shots/liveops-woodfloor-pinewood-medium-956x440.png' });
  // Low graphics: nothing drawn
  await look(page, 'forest', -317, -210, 'low');
  await page.waitForTimeout(800);
  expect((await info(page)).reach).toBe(0);
  expect(errors).toEqual([]);
  await browser.close();

  const off = await open('?gpu=1&world=2&woodfloor=0');
  expect(await off.page.evaluate(() => !!(window as unknown as { __tfWoodFloor?: unknown }).__tfWoodFloor)).toBe(false);
  await off.browser.close();
});
