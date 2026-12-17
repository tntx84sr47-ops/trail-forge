import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W150 V1-MEADOW-BLOOM: in the W149 meadow ring round the hero the blades come in patches of fresh green, dry
 * olive and straw, and wildflowers (ox-eye daisies, buttercups, white clover) grow in drifts. A/B with ?meadowbloom=0
 * from the same spot. 956x440 touch, SwiftShader. Shots: docs/shots/world-w150-v1-meadow-bloom{,-off}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TD = { at(x: number, z: number): number };
type BQ = { flowers: number; kinds: Record<string, number>; season: string; tinted: number; ms: number };

async function frame(page: Page, q: string, shot: string) {
  await page.goto(APP + '?world=1&jac=0&bgfast=1' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && !!(window as unknown as { __tfTrodden?: TD }).__tfTrodden, null, { timeout: 120_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint,#tf-hero-plate,#q1-scene{display:none!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const td = (window as unknown as { __tfTrodden: TD }).__tfTrodden;
    const core = await import('/src/render/world2/v1-meadow-bloom-core.ts' as string);
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
    // a flower drift in open meadow near the camp (the heart of a drift, untrodden round it)
    const c = st.camp;
    let a = { x: c.x + 20, z: c.z };
    search: for (let r = 14; r < 70; r += 2) {
      for (let k = 0; k < 36; k++) {
        const ang = (k / 36) * Math.PI * 2, x = c.x + Math.cos(ang) * r, z = c.z + Math.sin(ang) * r;
        if (core.driftAt(x, z, st.seed) < 0.9) continue;
        let ok = true;
        for (let dx = -4; dx <= 4 && ok; dx += 2) for (let dz = -4; dz <= 4 && ok; dz += 2) {
          const y = tf.heightAt(x + dx, z + dz);
          if (td.at(x + dx, z + dz) > 0.02 || y < 5.5 || y > 15) ok = false;
        }
        if (ok) { a = { x, z }; break search; }
      }
    }
    const kind = core.kindAt(a.x, a.z, st.seed);
    const p = st.player.position;
    st.player.mounted = false;
    p.x = a.x + 5; p.z = a.z + 5; // beside the drift, out of the shot
    await new Promise((res) => setTimeout(res, 3500));
    const ex = a.x - 2.6, ez = a.z - 0.4;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.25, ez], [a.x + 1, tf.heightAt(a.x + 1, a.z), a.z]);
    await new Promise((res) => setTimeout(res, 2500));
    const bq = (window as unknown as { __tfMeadowBloom?: BQ }).__tfMeadowBloom;
    return { a, kind, bloom: bq ? JSON.parse(JSON.stringify(bq)) : null };
  });
  await page.screenshot({ path: shot });
  return r;
}

test('W150: meadow colour patches and wildflower drifts in the meadow ring (A/B with ?meadowbloom=0)', async () => {
  test.setTimeout(480_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const wet = await frame(page, '', 'docs/shots/world-w150-v1-meadow-bloom-956x440.png');
  console.log('W150 wet', JSON.stringify(wet));
  expect(wet.bloom!.season).toBe('wet'); // the temperate family meadow always blooms (the game's seasons are Florida's)
  expect(wet.bloom!.tinted).toBeGreaterThan(2000); // every ring blade carries its colour
  expect(wet.bloom!.flowers).toBeGreaterThan(150);
  expect(wet.bloom!.flowers).toBeLessThanOrEqual(3000);
  expect(wet.bloom!.kinds[wet.kind]).toBeGreaterThan(20); // the drift in view
  expect(wet.bloom!.ms).toBeLessThan(40);
  const off = await frame(page, '&meadowbloom=0', 'docs/shots/world-w150-v1-meadow-bloom-off-956x440.png');
  console.log('W150 off', JSON.stringify(off));
  expect(off.bloom!.flowers).toBe(0);
  expect(off.bloom!.tinted).toBe(0);
  await browser.close();
});
