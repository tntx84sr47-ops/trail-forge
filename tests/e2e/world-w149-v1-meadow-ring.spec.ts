import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W149 V1-MEADOW-RING: on the family (v1) world a dense ring of grass blades grows round the hero, so the close
 * meadow reads as grass, not ground texture. A/B against ?meadowring=0 from the same spot (the ring is laid the same way
 * every load); then from above, before and after the hero walked a 12 m track through it (the W148 trample shows as a
 * flattened lane; ?habitat=0 so only grass is in view). 956x440 touch, SwiftShader.
 * Shots: docs/shots/world-w149-v1-meadow-ring{,-off,-top,-walked}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TD = { at(x: number, z: number): number };
type MR = { perM2: number; shown: number; cells: number; built: number; lays: number; ms: number };

async function frame(page: Page, q: string, shot: string, walk = false, top = false) {
  await page.goto(APP + '?world=1&jac=0&bgfast=1' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt && !!(window as unknown as { __tfTrodden?: TD }).__tfTrodden, null, { timeout: 120_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint,#tf-hero-plate,#q1-scene{display:none!important}' });
  const r = await page.evaluate(async ([walk, top]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const td = (window as unknown as { __tfTrodden: TD }).__tfTrodden;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.4; }, 100);
    // open meadow near the camp (no path within 3 m), the hero in it; the camera behind at eye height
    const c = st.camp;
    let a = { x: c.x + 20, z: c.z }, ux = 1, uz = 0;
    search: for (let r = 18; r < 60; r += 3) {
      for (let k = 0; k < 24; k++) {
        const ang = (k / 24) * Math.PI * 2;
        const x = c.x + Math.cos(ang) * r, z = c.z + Math.sin(ang) * r;
        const tx = -Math.sin(ang), tz = Math.cos(ang);
        let ok = true;
        for (let s = -4; s <= 12 && ok; s += 1) {
          const px = x + tx * s, pz = z + tz * s, y = tf.heightAt(px, pz);
          if (td.at(px, pz) > 0.02 || y < 5.5 || y > 15) ok = false;
          for (const o of [-3, 3]) if (ok && td.at(px - tz * o, pz + tx * o) > 0.02) ok = false;
        }
        if (ok) { a = { x, z }; ux = tx; uz = tz; break search; }
      }
    }
    const p = st.player.position;
    st.player.mounted = false;
    p.x = a.x + ux * 3; p.z = a.z + uz * 3;
    await new Promise((res) => setTimeout(res, 3000));
    if (walk) { // W148 on the ring: the hero walks a track through the grass, then stands aside
      for (let t = -1; t <= 11; t += 0.15) {
        p.x = a.x + ux * t; p.z = a.z + uz * t;
        await new Promise((res) => setTimeout(res, 60));
      }
      p.x = a.x + ux * 9 + uz * 2.5; p.z = a.z + uz * 9 - ux * 2.5;
      await new Promise((res) => setTimeout(res, 600));
    }
    if (top) { // from above the middle of the walked line, looking down along it
      const m = { x: a.x + ux * 5, z: a.z + uz * 5 };
      const ex = m.x - ux * 3, ez = m.z - uz * 3;
      tf.camAt([ex, tf.heightAt(ex, ez) + 5, ez], [m.x, tf.heightAt(m.x, m.z), m.z]);
    } else {
      const ex = a.x - ux * 1.5 - uz * 1.2, ez = a.z - uz * 1.5 + ux * 1.2;
      const m = { x: a.x + ux * 8, z: a.z + uz * 8 };
      tf.camAt([ex, tf.heightAt(ex, ez) + 1.5, ez], [m.x, tf.heightAt(m.x, m.z) + 0.2, m.z]);
    }
    await new Promise((res) => setTimeout(res, 2500));
    // the ring follows the hero: 10 m on, it is re-laid round the new spot (and the cells behind are reused)
    const first = JSON.parse(JSON.stringify((window as unknown as { __tfMeadowRing?: MR }).__tfMeadowRing ?? null));
    return { a, first };
  }, [walk, top]);
  await page.screenshot({ path: shot });
  const moved = await page.evaluate(async () => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    st.player.position.x += 10;
    await new Promise((res) => setTimeout(res, 1500));
    return JSON.parse(JSON.stringify((window as unknown as { __tfMeadowRing?: MR }).__tfMeadowRing ?? null));
  });
  return { ...r, moved };
}

test('W149: a dense ring of meadow grass round the hero (A/B with ?meadowring=0)', async () => {
  test.setTimeout(420_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const on = await frame(page, '', 'docs/shots/world-w149-v1-meadow-ring-956x440.png');
  console.log('W149 on', JSON.stringify(on));
  expect(on.first.perM2).toBeGreaterThanOrEqual(3);
  expect(on.first.shown).toBeGreaterThan(2000); // thousands of blades round the hero
  expect(on.first.shown).toBeLessThanOrEqual(12000);
  expect(on.moved.lays).toBeGreaterThan(on.first.lays); // re-laid as the hero walks
  expect(on.moved.shown).toBeGreaterThan(2000);
  expect(on.moved.ms).toBeLessThan(40); // re-lay cost on SwiftShader's CPU (cached cells)
  const off = await frame(page, '&meadowring=0', 'docs/shots/world-w149-v1-meadow-ring-off-956x440.png');
  console.log('W149 off', JSON.stringify(off));
  expect(off.first?.shown ?? 0).toBe(0);
  await frame(page, '&habitat=0', 'docs/shots/world-w149-v1-meadow-ring-top-956x440.png', false, true);
  const walked = await frame(page, '&habitat=0', 'docs/shots/world-w149-v1-meadow-ring-walked-956x440.png', true, true);
  console.log('W149 walked', JSON.stringify(walked.first));
  expect(walked.first.shown).toBeGreaterThan(2000);
  await browser.close();
});
