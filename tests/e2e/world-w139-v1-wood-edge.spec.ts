import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W139 V1-WOOD-EDGE: on the family (v1) world each named wood meets the meadow through a band of bushes, low
 * plants and young trees of its own kind (a forest edge), not bare trunks on grass. A/B of Oak Wood's sunny edge from
 * the meadow, same camera: `?woodedge=0` (before) and the default. 956x440 touch, SwiftShader. Shots:
 * docs/shots/world-w139-v1-wood-edge-before-956x440.png and docs/shots/world-w139-v1-wood-edge-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Edge = { planned: number; placed: number; byKind: Record<string, number>; woods: string[]; spots: { wood: string; x: number; z: number }[] };
type Heart = { id: string; x: number; z: number };

async function open(page: Page, q: string): Promise<{ edge: Edge; hearts: Heart[] }> {
  await page.goto(APP + `?world=1&bgfast=1&jac=0&lang=en${q}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Woodland?: { hearts(): unknown[] } }).__tfV1Woodland?.hearts().length ?? 0) > 0, null, { timeout: 120_000 });
  return page.evaluate(() => {
    const w = window as unknown as { __tfWoodEdge: Edge; __tfV1Woodland: { hearts(): Heart[] } };
    return { edge: JSON.parse(JSON.stringify(w.__tfWoodEdge)) as Edge, hearts: w.__tfV1Woodland.hearts() };
  });
}

/** From the meadow, `back` m out from the edge spot (away from the giant), at eye height, looking at the edge. */
async function look(page: Page, eye: number[], at: number[]): Promise<void> {
  await page.evaluate(async ({ eye, at }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const p = tf.state.player.position;
    const dx = eye[0]! - at[0]!, dz = eye[1]! - at[1]!, L = Math.hypot(dx, dz) || 1;
    p.x = eye[0]! + (dx / L) * 12; p.z = eye[1]! + (dz / L) * 12; p.y = tf.heightAt(p.x, p.z) + 0.1; // the companion follows: both behind the camera
    tf.camAt([eye[0]!, tf.heightAt(eye[0]!, eye[1]!) + 1.8, eye[1]!], [at[0]!, tf.heightAt(at[0]!, at[1]!) + 1.4, at[1]!]);
    await new Promise((r) => setTimeout(r, 3500));
  }, { eye, at });
}

test('W139: bushes and saplings at the named woods’ edges', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const on = await open(page, '');
  console.log('W139 edge', JSON.stringify({ ...on.edge, spots: on.edge.spots.length }));
  expect(on.edge.placed).toBeGreaterThan(40);
  expect(on.edge.placed).toBeLessThanOrEqual(on.edge.planned);
  expect(on.edge.woods.length).toBe(on.hearts.length);
  expect(on.edge.byKind.Bush_1 ?? 0).toBeGreaterThan(0);
  // Oak Wood's sunny edge: the spot farthest +z from its giant (the south side)
  const h = on.hearts.find((q) => q.id === 'wood:Oak Wood') ?? on.hearts[0]!;
  const mine = on.edge.spots.filter((s) => s.wood === h.id);
  const s = mine.reduce((a, b) => (b.z - h.z > a.z - h.z ? b : a));
  const dx = s.x - h.x, dz = s.z - h.z, L = Math.hypot(dx, dz) || 1;
  const eye = [s.x + (dx / L) * 13, s.z + (dz / L) * 13], at = [s.x - (dx / L) * 4, s.z - (dz / L) * 4];
  await look(page, eye, at);
  await page.screenshot({ path: 'docs/shots/world-w139-v1-wood-edge-956x440.png' });
  const off = await open(page, '&woodedge=0');
  expect(off.edge.placed).toBe(0);
  await look(page, eye, at);
  await page.screenshot({ path: 'docs/shots/world-w139-v1-wood-edge-before-956x440.png' });
  await browser.close();
});
