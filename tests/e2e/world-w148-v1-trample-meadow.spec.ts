import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W148 V1-TRAMPLE-MEADOW: the hero walks 12 m across the open meadow on the family (v1) world; the grass blades
 * behind lie flattened along the track (the moving trample texture read in the blade shader). Before/after on the same
 * page (the blades are placed at random per load), with ?gpu (the phone's blade count, not the software fallback's) and
 * ?habitat=0 (LIVEOPS region tufts off, so the blades show). Then ?trample=0 records nothing. 956x440 touch, SwiftShader.
 * Shots: docs/shots/world-w148-v1-trample-meadow-{before,after}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type TD = { stats: { trample: number }; at(x: number, z: number): number };
type TQ = { pts: number; field?: { cells: number; ticks: number; ms: number } };
type W = { __tf: TF; __tfTrodden: TD; __tfTrample: TQ; __w148: { a: { x: number; z: number }; ux: number; uz: number } };

async function open(page: Page, q: string) {
  await page.goto(APP + '?world=1&jac=0&bgfast=1&habitat=0&gpu' + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as W).__tf?.camAt && !!(window as unknown as W).__tfTrodden, null, { timeout: 120_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint,#tf-hero-plate{display:none!important}' });
  return page.evaluate(async () => {
    const w = window as unknown as W;
    const tf = w.__tf, td = w.__tfTrodden;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.4; }, 100);
    // open meadow near the camp: a straight line, untrodden on and beside it, dry land
    const c = st.camp;
    let a = { x: 0, z: 0 }, ux = 1, uz = 0;
    search: for (let r = 18; r < 60; r += 3) {
      for (let k = 0; k < 24; k++) {
        const ang = (k / 24) * Math.PI * 2;
        const x = c.x + Math.cos(ang) * r, z = c.z + Math.sin(ang) * r;
        const tx = -Math.sin(ang), tz = Math.cos(ang);
        let ok = true;
        for (let s = -4; s <= 14 && ok; s += 1) {
          const px = x + tx * s, pz = z + tz * s, y = tf.heightAt(px, pz);
          if (td.at(px, pz) > 0.02 || y < 5.5 || y > 15) ok = false;
          for (const o of [-3, 3]) if (ok && td.at(px - tz * o, pz + tx * o) > 0.02) ok = false;
        }
        if (ok) { a = { x, z }; ux = tx; uz = tz; break search; }
      }
    }
    w.__w148 = { a, ux, uz };
    const p = st.player.position;
    st.player.mounted = false;
    p.x = a.x + ux * 14; p.z = a.z + uz * 14; // out of the shot, ahead
    // the camera low beside the start of the line, looking along it
    const ex = a.x - ux * 2.5 - uz * 0.7, ez = a.z - uz * 2.5 + ux * 0.7;
    const m = { x: a.x + ux * 3, z: a.z + uz * 3 };
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.3, ez], [m.x, tf.heightAt(m.x, m.z), m.z]);
    await new Promise((res) => setTimeout(res, 4000));
    return { a, trampleMats: td.stats.trample };
  });
}

async function walk(page: Page) {
  return page.evaluate(async () => {
    const w = window as unknown as W;
    const { a, ux, uz } = w.__w148;
    const p = w.__tf.state.player.position;
    p.x = a.x - ux * 2; p.z = a.z + uz * -2; // a jump: starts a new track
    await new Promise((res) => setTimeout(res, 300));
    for (let s = -2; s <= 12; s += 0.15) {
      p.x = a.x + ux * s; p.z = a.z + uz * s;
      await new Promise((res) => setTimeout(res, 60));
    }
    p.x = a.x + ux * 14; p.z = a.z + uz * 14;
    await new Promise((res) => setTimeout(res, 1500));
    const tq = w.__tfTrample;
    return { pts: tq.pts, field: tq.field ? { ...tq.field } : null };
  });
}

test('W148: meadow grass lies flattened along the track the hero walked (before/after; ?trample=0 off)', async () => {
  test.setTimeout(540_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  const on = await open(page, '');
  await page.screenshot({ path: 'docs/shots/world-w148-v1-trample-meadow-before-956x440.png' });
  const walked = await walk(page);
  await page.screenshot({ path: 'docs/shots/world-w148-v1-trample-meadow-after-956x440.png' });
  console.log('W148 on', JSON.stringify({ ...on, walked }));
  expect(on.trampleMats).toBeGreaterThanOrEqual(1); // the grass blades' material (and the W149 meadow ring's)
  expect(walked.pts).toBeGreaterThan(30);
  expect(walked.field!.cells).toBeGreaterThan(150); // a 14 m track about 1.3 m wide, in 25 cm cells
  expect(walked.field!.ms).toBeLessThan(8);
  const off = await open(page, '&trample=0');
  const offWalked = await walk(page);
  console.log('W148 off', JSON.stringify({ ...off, offWalked }));
  expect(off.trampleMats).toBe(0);
  expect(offWalked.pts).toBe(0);
  await browser.close();
});
