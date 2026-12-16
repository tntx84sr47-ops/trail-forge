import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W135 V1-TRAIL-SIGNS: on the family (v1) world a small signpost stands where each wood trail (W134) leaves the
 * footpath, its board pointing along the trail with the wood's name; switching RU/EN repaints the names. 956x440
 * touch, SwiftShader. Shots: docs/shots/world-w135-v1-trail-signs-956x440.png (EN) and …-ru-956x440.png (after the
 * language button).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Qa = { signs: number; names: string[]; locale: string; paints: number; at: { id: string; x: number; z: number; y: number }[] };
type Sign = { id: string; x: number; z: number; dir: { x: number; z: number } };

const qa = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns)) as Qa);

/** From the trail's side of the sign, a few metres off, at eye height: the board and its name in view. */
async function look(page: Page, s: Sign): Promise<void> {
  await page.evaluate(async (s) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const nx = -s.dir.z, nz = s.dir.x; // the side the sign stands on (its front face looks this way)
    const ex = s.x - nx * 3.4 - s.dir.x * 0.6, ez = s.z - nz * 3.4 - s.dir.z * 0.6;
    const p = tf.state.player.position;
    p.x = ex - nx * 12; p.z = ez - nz * 12; p.y = tf.heightAt(p.x, p.z) + 0.1; // the companion follows: both behind the camera
    const tx = s.x + s.dir.x * 0.45, tz = s.z + s.dir.z * 0.45;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.55, ez], [tx, tf.heightAt(s.x, s.z) + 1.35, tz]);
    await new Promise((r) => setTimeout(r, 3500));
  }, s);
}

test('W135: a named signpost where each wood trail leaves the footpath (RU/EN)', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  await page.goto(APP + '?world=1&bgfast=1&jac=0&lang=en', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfTrailSigns?: Qa }).__tfTrailSigns?.signs ?? 0) > 0, null, { timeout: 90_000 });
  const en = await qa(page);
  const trails = await page.evaluate(() => (window as unknown as { __tfWoodTrails: { trails: number } }).__tfWoodTrails.trails);
  console.log('W135 EN', JSON.stringify(en), 'trails', trails);
  expect(en.signs).toBe(trails);
  expect(en.locale).toBe('en');
  for (const n of en.names) expect(n).toMatch(/^[A-Za-z ]+$/);
  const signs: Sign[] = await page.evaluate(() => {
    // the same signs the mesh was built from (positions and the trail direction)
    const w = window as unknown as { __tfTrailSigns: Qa; __tfWoodTrails: { list: { id: string; a: [number, number]; b: [number, number] }[] } };
    return w.__tfTrailSigns.at.map((s) => {
      const t = w.__tfWoodTrails.list.find((q) => q.id === `trail-${s.id}`)!;
      const dx = t.b[0] - t.a[0], dz = t.b[1] - t.a[1], L = Math.hypot(dx, dz) || 1;
      return { id: s.id, x: s.x, z: s.z, dir: { x: dx / L, z: dz / L } };
    });
  });
  const oak = signs.find((s) => s.id === 'wood:Oak Wood') ?? signs[0]!;
  await look(page, oak);
  await page.screenshot({ path: 'docs/shots/world-w135-v1-trail-signs-956x440.png' });
  // the language button: the names repaint in Russian
  await page.evaluate(() => (document.querySelector('[data-act="lang"]') as HTMLButtonElement).click());
  await look(page, oak);
  await page.waitForFunction(() => (window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns.locale === 'ru', null, { timeout: 30_000 });
  await look(page, oak);
  const ru = await qa(page);
  console.log('W135 RU', JSON.stringify({ locale: ru.locale, paints: ru.paints }));
  expect(ru.paints).toBe(en.paints + 1);
  await page.screenshot({ path: 'docs/shots/world-w135-v1-trail-signs-ru-956x440.png' });
  await browser.close();
});
