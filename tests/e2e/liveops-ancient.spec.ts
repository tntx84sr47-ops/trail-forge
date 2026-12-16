import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-ANCIENT at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, v2 Moontrail world, High graphics):
 * A1 a stone circle and a standing stone; A2 a round barrow with its kerb and a dolmen; Low draws nothing;
 * ?ancient=0 adds nothing. SwiftShader: colours and shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type MO = { kind: string; x: number; z: number; y: number; yaw: number; r: number; stones: unknown[] };
type SI = { on: boolean; reach: number; monuments: MO[]; shown: { monuments: number; stones: number; mounds: number; capstones: number } };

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

const look = (page: import('@playwright/test').Page, eye: [number, number], up: number, at: [number, number, number], quality = 'high') =>
  page.evaluate(([ex, ez, u, ax, ay, az, q]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    [...document.querySelectorAll('button')].find((b) => /^(Skip|Пропустить)$/.test((b.textContent ?? '').trim()))?.click();
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard').forEach((e) => e.remove());
    tf.command({ type: 'setQuality', q });
    tf.state.timeOfDay = 0.42;
    tf.state.weather = 'clear';
    const p = tf.state.player.position;
    p.x = (ex as number) + 18; p.z = (ez as number) + 18; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.camAt([ex as number, Math.max(tf.heightAt(ex as number, ez as number), ay as number - 1) + (u as number), ez as number], [ax as number, ay as number, az as number]);
  }, [eye[0], eye[1], up, at[0], at[1], at[2], quality] as const);

const info = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfAncient: SI }).__tfAncient)) as SI);

const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z]);

/** Looks at monument m from `dist` m off, `up` m above the ground, aiming `aim` m above its foot. */
async function view(page: import('@playwright/test').Page, m: MO, dist: number, up: number, aim: number, name: string) {
  const a = m.yaw + 0.5;
  const y = await hAt(page, m.x, m.z);
  await look(page, [m.x + Math.sin(a) * dist, m.z + Math.cos(a) * dist], up, [m.x, y + aim, m.z]);
  await page.waitForTimeout(4500);
  const i = await info(page);
  expect(i.reach).toBeGreaterThan(0);
  expect(i.shown.monuments).toBeGreaterThan(0);
  await page.screenshot({ path: `docs/shots/liveops-ancient-${name}-956x440.png` });
  return i;
}

const sights: Record<string, [number, number, number]> = { circle: [15, 3.2, 0.9], menhir: [8, 1.6, 1.6], barrow: [16, 1.8, 1.2], dolmen: [7.5, 1.7, 1.0] };

for (const [stage, kinds] of [['A1', ['circle', 'menhir']], ['A2', ['barrow', 'dolmen']]] as const) {
  test(`GFX-ANCIENT ${stage}: ${kinds.join(' and ')}`, async () => {
    test.setTimeout(600_000);
    const { browser, page, errors } = await open('?gpu=1&world=2');
    await look(page, [0, 0], 2, [10, 0, 10]);
    await page.waitForFunction(() => (window as unknown as { __tfAncient: SI }).__tfAncient.monuments.length > 0, null, { timeout: 90_000 });
    const all = (await info(page)).monuments;
    for (const k of kinds) {
      const m = all.find((q) => q.kind === k);
      expect(m, k).toBeTruthy();
      const [d, u, aim] = sights[k]!;
      const i = await view(page, m!, d, u, aim, k);
      expect(i.shown.stones).toBeGreaterThan(0);
      if (k === 'barrow') expect(i.shown.mounds).toBeGreaterThan(0);
      if (k === 'dolmen') expect(i.shown.capstones).toBeGreaterThan(0);
    }
    if (stage === 'A2') {
      await look(page, [0, 0], 2, [5, 0, 5], 'low');
      await page.waitForTimeout(800);
      expect((await info(page)).reach).toBe(0);
    }
    expect(errors).toEqual([]);
    await browser.close();
  });
}

test('GFX-ANCIENT: ?ancient=0 adds nothing', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await open('?gpu=1&world=2&ancient=0');
  expect(await page.evaluate(() => (window as unknown as { __tfAncient?: unknown }).__tfAncient === undefined)).toBe(true);
  await browser.close();
});
