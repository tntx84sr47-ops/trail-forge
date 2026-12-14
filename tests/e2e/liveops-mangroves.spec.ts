import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-MANGROVES at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 world): a new Florida world grows
 * mangroves along the Warm Coast river. A close look at one stand and a wide look down the channel, each with the layer
 * hidden / shown (same page, same camera; shots to docs/shots); none on the default map; ?mangroves=0 adds nothing.
 * SwiftShader: colours and shapes, not phone speed.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type MG = { total: number; drawn: number; hidden: boolean; trees: { x: number; y: number; z: number }[] };

async function open(query: string, florida: boolean) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && /shader|webgl|program/i.test(m.text())) errors.push(m.text().slice(0, 300)); });
  await page.goto(APP + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  if (florida) {
    await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
    await page.waitForTimeout(3500);
  }
  await page.waitForTimeout(2000);
  return { browser, page, errors };
}

/** Player next to the stand nearest (x, z); camera `eye` metres off the tree, looking at it. */
const look = (page: import('@playwright/test').Page, near: number[], eye: number[], lift: number) =>
  page.evaluate(([n, e, l]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const mg = (window as unknown as { __tfMangroves: MG }).__tfMangroves;
    document.getElementById('tutSkip')?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((x) => x.remove());
    tf.command({ type: 'setQuality', q: 'high' });
    tf.state.timeOfDay = 0.4;
    tf.state.weather = 'clear';
    const nn = n as number[], ee = e as number[];
    let t = mg.trees[0]!, bd = Infinity;
    for (const m of mg.trees) { const d = Math.hypot(m.x - nn[0]!, m.z - nn[1]!); if (d < bd) { bd = d; t = m; } }
    const p = tf.state.player.position;
    p.x = t.x + ee[0]! * 0.6; p.z = t.z + ee[2]! * 0.6; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([t.x + ee[0]!, t.y + ee[1]!, t.z + ee[2]!], [t.x, t.y + (l as number), t.z]);
    return t;
  }, [near, eye, lift] as const);

test('GFX-MANGROVES: stands on the Warm Coast river banks on Florida, none elsewhere, ?mangroves=0 off', async () => {
  test.setTimeout(400_000);
  const { browser, page, errors } = await open('?gpu=1&world=2', true);
  const info0 = await page.evaluate(() => { const m = (window as unknown as { __tfMangroves: MG }).__tfMangroves; return { total: m.total, drawn: m.drawn }; });
  const hide = (h: boolean) => page.evaluate((hh) => { (window as unknown as { __tfMangroves: MG }).__tfMangroves.hidden = hh; }, h);
  const shots: Record<string, unknown> = {};
  for (const [tag, near, eye, lift] of [['close', [470, 200], [9, 2.2, 9], 2.2], ['channel', [660, 490], [-34, 14, -30], 0]] as const) {
    shots[tag] = await look(page, near as unknown as number[], eye as unknown as number[], lift);
    await page.waitForTimeout(6000); // terrain + region plants stream in
    shots[tag + 'Drawn'] = await page.evaluate(() => (window as unknown as { __tfMangroves: MG }).__tfMangroves.drawn);
    for (const [v, h] of [['off', true], ['on', false]] as const) {
      await hide(h);
      await look(page, near as unknown as number[], eye as unknown as number[], lift);
      await page.waitForTimeout(700);
      await page.screenshot({ path: `docs/shots/liveops-mangroves-${tag}-${v}-956x440.png` });
    }
  }
  await browser.close();

  const off = await open('?gpu=1&world=2&mangroves=0', true);
  const offState = await off.page.evaluate(() => !!(window as unknown as { __tfMangroves?: unknown }).__tfMangroves);
  await off.browser.close();
  const home = await open('?gpu=1&world=2', false);
  const homeInfo = await home.page.evaluate(() => { const m = (window as unknown as { __tfMangroves: MG }).__tfMangroves; return { total: m.total, drawn: m.drawn }; });
  await home.browser.close();
  console.log('[GFX-MANGROVES]', JSON.stringify({ info0, shots, offState, homeInfo, errors }));
  expect(errors).toEqual([]);
  expect(info0.total).toBeGreaterThan(40);
  expect(shots.closeDrawn as number).toBeGreaterThan(5);
  expect(shots.closeDrawn as number).toBeLessThan(info0.total + 1);
  expect(offState).toBe(false);
  expect(homeInfo.total).toBe(0);
  expect(homeInfo.drawn).toBe(0);
});
