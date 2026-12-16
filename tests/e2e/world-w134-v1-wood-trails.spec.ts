import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT, launch, tap } from './helpers/touch';

/**
 * WORLD W134 V1-WOOD-TRAILS: on the family (v1) world a narrow trodden trail leads into each named wood, from the
 * nearest footpath / village / camp to just short of its giant (W131). A/B along the Oak Wood trail from the same
 * camera: `?woodtrails=0` (before) and the default. 956x440 touch, SwiftShader. Shots:
 * docs/shots/world-w134-v1-wood-trails-before-956x440.png and docs/shots/world-w134-v1-wood-trails-956x440.png; the map
 * (Oak Wood found, so W129 frames Deer Grove): docs/shots/world-w134-v1-wood-trails-map-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Qa = { trails: number; metres: number; verts: number; list: { id: string; m: number; a: [number, number]; b: [number, number] }[] };
type Pt = { x: number; z: number };

async function open(page: Page, q: string): Promise<{ qa: Qa; named: number; oak: Pt[] }> {
  await page.goto(APP + `?world=1&bgfast=1&jac=0&lang=en${q}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Country?: { colliders(): number } }).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  return page.evaluate(() => {
    const w = window as unknown as { __tfWoodTrails: Qa; __tfV1Woodland: { named(st: unknown): unknown[] }; __tf: TF };
    return { qa: JSON.parse(JSON.stringify(w.__tfWoodTrails)) as Qa, named: w.__tfV1Woodland.named(w.__tf.state).length, oak: [] as Pt[] };
  });
}

/** Stand on the trail a third of the way in and look along it (the camp-side end behind you). */
async function lookAlong(page: Page, a: Pt, b: Pt): Promise<void> {
  await page.evaluate(async ([ax, az, bx, bz]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const L = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / L, uz = (bz - az) / L;
    const ex = ax + ux * Math.min(40, L * 0.35), ez = az + uz * Math.min(40, L * 0.35);
    const p = tf.state.player.position;
    p.x = ex - ux * 14; p.z = ez - uz * 14; p.y = tf.heightAt(p.x, p.z) + 0.1; // the companion follows: both behind the camera
    const tx = ex + ux * 22, tz = ez + uz * 22;
    tf.camAt([ex, tf.heightAt(ex, ez) + 2.4, ez], [tx, tf.heightAt(tx, tz) + 0.4, tz]);
    await new Promise((r) => setTimeout(r, 3500));
  }, [a.x, a.z, b.x, b.z]);
}

test('W134: a trodden trail into each named wood', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const after = await open(page, '');
  console.log('W134 trails', JSON.stringify(after.qa));
  expect(after.qa.trails).toBeGreaterThan(0);
  expect(after.qa.trails).toBeLessThanOrEqual(after.named);
  expect(after.qa.verts).toBeGreaterThan(20);
  const oak = after.qa.list.find((t) => t.id === 'trail-wood:Oak Wood') ?? after.qa.list[0]!;
  const a = { x: oak.a[0], z: oak.a[1] }, b = { x: oak.b[0], z: oak.b[1] };
  await lookAlong(page, a, b);
  await page.screenshot({ path: 'docs/shots/world-w134-v1-wood-trails-956x440.png' });
  const before = await open(page, '&woodtrails=0');
  expect(before.qa.trails).toBe(0);
  await lookAlong(page, a, b);
  await page.screenshot({ path: 'docs/shots/world-w134-v1-wood-trails-before-956x440.png' });
  await browser.close();
});

test('W134: the family map draws the trails into the woods', async () => {
  test.setTimeout(420_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=1&bgfast=1&jac=0&lang=en');
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; }, 100);
    document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Country?: { colliders(): number } }).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 90_000 });
  await page.waitForFunction(() => (window as unknown as { __tfMiniRelief?: { ready: boolean } }).__tfMiniRelief?.ready === true, null, { timeout: 120_000, polling: 250 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 30_000 });
  // Oak Wood already found on this device: the map frames the next wood (W129), its trail on the way
  await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    localStorage.setItem(`tf.v1woods.${st.seed}`, JSON.stringify(['wood:Oak Wood']));
  });
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/Skip all/.test(b.textContent ?? '')) (b as HTMLButtonElement).click(); }));
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    if (await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 8_000 }).then(() => true, () => false)) break;
  }
  await page.waitForFunction(() => document.getElementById('mapV2Canvas')!.dataset.relief === '1', null, { timeout: 180_000, polling: 250 });
  await page.waitForFunction(() => ((window as unknown as { __tfMapWoodland?: { draws: number } }).__tfMapWoodland?.draws ?? 0) > 0, null, { timeout: 60_000 });
  await page.waitForTimeout(800);
  const wl = await page.evaluate(() => ({ ...(window as unknown as { __tfMapWoodland: Record<string, unknown> }).__tfMapWoodland }));
  console.log('W134 map', JSON.stringify(wl));
  expect(wl.trails as number).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/world-w134-v1-wood-trails-map-956x440.png' });
  await browser.close();
});
