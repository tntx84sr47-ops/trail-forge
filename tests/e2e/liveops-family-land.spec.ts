import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-FAMILY-LAND at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1, the family v1 world, High
 * graphics): F1 the LIVEOPS ponds, old stones and ruins on the v1 world (a village pond, a monument, a ruin if the
 * ground has one); F2 a hay meadow, a charcoal hearth, a bee yard and a sheep fold there; F3 a fallen tree in its woods (the forest floor there is WORLD's W122). SwiftShader: colours and
 * shapes.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type MO = { kind: string; x: number; z: number; yaw: number; r?: number; level?: number };
type SI = { on: boolean; reach: number; ponds?: MO[]; monuments?: MO[]; ruins?: MO[]; meadows?: MO[]; hearths?: MO[]; yards?: MO[]; folds?: MO[]; shown: Record<string, number> };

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

const info = (page: import('@playwright/test').Page, layer: string) => page.evaluate((l) => JSON.parse(JSON.stringify((window as unknown as Record<string, SI>)[l])) as SI, layer);

const hAt = (page: import('@playwright/test').Page, x: number, z: number) =>
  page.evaluate(([a, b]) => (window as unknown as { __tf: TF }).__tf.heightAt(a as number, b as number), [x, z]);

/** Looks at m from `dist` m off at `off` rad from its frame's +z, `up` m above the ground, aiming `aim` m above it. */
async function view(page: import('@playwright/test').Page, layer: string, m: MO, off: number, dist: number, up: number, aim: number, name: string) {
  const a = m.yaw + off;
  const y = m.level ?? (await hAt(page, m.x, m.z));
  await look(page, [m.x + Math.sin(a) * dist, m.z + Math.cos(a) * dist], up, [m.x, y + aim, m.z]);
  await page.waitForTimeout(4500);
  const i = await info(page, layer);
  expect(i.reach).toBeGreaterThan(0);
  await page.screenshot({ path: `docs/shots/liveops-family-${name}-956x440.png` });
  return i;
}

test('GFX-FAMILY-LAND F1: ponds, old stones and ruins on the family (v1) world', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=1');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => {
    const w = window as unknown as Record<string, SI>;
    return (w.__tfPonds?.ponds?.length ?? 0) > 0 && (w.__tfAncient?.monuments?.length ?? 0) > 0;
  }, null, { timeout: 120_000 });
  expect(await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.worldV ?? 1)).not.toBe(2);
  const ps = (await info(page, '__tfPonds')).ponds!, ms = (await info(page, '__tfAncient')).monuments!, rs = (await info(page, '__tfRuins')).ruins ?? [];
  const vp = [...ps].sort((a, b) => b.r! - a.r!)[0]!;
  expect((await view(page, '__tfPonds', vp, 0.3, vp.r! + 7, 1.8, 0.3, 'pond')).shown.ponds).toBeGreaterThan(0);
  const circle = ms.find((m) => m.kind === 'circle') ?? ms[0]!;
  expect((await view(page, '__tfAncient', circle, 0.5, circle.kind === 'circle' ? 15 : 9, 3, 0.9, 'stones')).shown.monuments).toBeGreaterThan(0);
  if (rs.length) {
    const r = rs[0]!;
    expect((await view(page, '__tfRuins', r, 0.55, r.kind === 'tower' ? 20 : 13, 2.2, 1.6, 'ruin')).shown.steadings + (await info(page, '__tfRuins')).shown.towers).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-FAMILY-LAND F2: hay meadows, woodcraft and sheep folds on the family (v1) world', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=1');
  await look(page, [0, 0], 2, [10, 0, 10]);
  await page.waitForFunction(() => {
    const w = window as unknown as Record<string, SI>;
    return (w.__tfHaymaking?.meadows?.length ?? 0) > 0 && (w.__tfWoodcraft?.hearths?.length ?? 0) > 0 && (w.__tfQuarry?.folds?.length ?? 0) > 0;
  }, null, { timeout: 120_000 });
  const m = (await info(page, '__tfHaymaking')).meadows![0]!;
  await view(page, '__tfHaymaking', m, 0.35, 26, 3.5, 0.5, 'hay');
  const w = await info(page, '__tfWoodcraft');
  const h = w.hearths![0]!;
  expect((await view(page, '__tfWoodcraft', h, 0.6, 12, 2.2, 1, 'hearth')).shown).toBeTruthy();
  if (w.yards?.length) await view(page, '__tfWoodcraft', w.yards[0]!, 0.6, 9, 1.8, 0.8, 'bees');
  const f = (await info(page, '__tfQuarry')).folds![0]!;
  await view(page, '__tfQuarry', f, 0.4, 14, 3, 0.5, 'fold');
  expect(errors).toEqual([]);
  await browser.close();
});

test('GFX-FAMILY-LAND F3: the windfall in the family (v1) woods', async () => {
  test.setTimeout(600_000);
  const { browser, page, errors } = await open('?gpu=1&world=1');
  await look(page, [0, 0], 2, [10, 0, 10]);
  type WT = { trees: number; near(x: number, z: number, r: number): MO[] };
  await page.waitForFunction(() => ((window as unknown as { __tfWindthrow?: WT }).__tfWindthrow?.trees ?? 0) > 0, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  const fallen = await page.evaluate(() => (window as unknown as { __tfWindthrow: WT }).__tfWindthrow.near(0, 0, 470));
  expect(fallen.length).toBeGreaterThan(0);
  const f = [...fallen].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0]!;
  const i = await view(page, '__tfWindthrow', { ...f, yaw: f.yaw + Math.PI / 2 }, 0, 9, 2, 0.6, 'windfall');
  expect(i.shown.trunk + i.shown.snag + i.shown.log).toBeGreaterThan(0);
  console.log(`fallen ${fallen.length}: ${fallen.map((q) => q.kind).join(', ')}`);
  expect(errors).toEqual([]);
  await browser.close();
});
