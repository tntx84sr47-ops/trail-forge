import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W144 V1-SIGN-TEXT: on the family (v1) world the wooden signs' lettering is drawn in its true shape (each sign
 * atlas row in its board's own aspect): a fingerpost and a giant's plaque, close up. 956x440 touch,
 * SwiftShader. Shots: docs/shots/world-w144-v1-sign-text-{post,plaque}-956x440.png (TF_SHOTS overrides the folder,
 * for a before/after against main).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type At = { id: string; x: number; z: number; y: number };
type Qa = { signs: number; posts: number; plaques: number; atlas?: { W: number; H: number; rows: number }; stretch?: number; at: (At & {})[]; postAt: (At & { dirs: { x: number; z: number }[] })[]; plaqueAt: (At & { face: { x: number; z: number } })[] };

const DIR = process.env.TF_SHOTS ?? 'docs/shots';
const qa = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns)) as Qa);

test('W144: the signs read in their true letter shapes', async () => {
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
  await page.waitForFunction(() => ((window as unknown as { __tfTrailSigns?: Qa }).__tfTrailSigns?.plaques ?? 0) > 0, null, { timeout: 120_000 });
  const q = await qa(page);
  console.log('W144 atlas', JSON.stringify({ atlas: q.atlas, stretch: q.stretch, signs: q.signs, posts: q.posts, plaques: q.plaques }));
  if (!process.env.TF_SHOTS) {
    expect(q.atlas!.rows).toBe(q.signs + q.postAt.reduce((n, p) => n + p.dirs.length, 0) + q.plaques * 2);
    expect(q.atlas!.H).toBeLessThanOrEqual(4096);
    expect(q.stretch!).toBeLessThan(0.02);
  }
  // look at a point from `d` m along the facing `f` (unit), eyes level with the board
  const look = async (p: At, f: { x: number; z: number }, d: number, h: number, shot: string) => {
    await page.evaluate(async ({ p, f, d, h }) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
      const plate = document.getElementById('tf-hero-plate');
      if (plate) plate.style.visibility = 'hidden';
      const ex = p.x + f.x * d, ez = p.z + f.z * d;
      const pl = tf.state.player.position;
      pl.x = p.x - f.x * 30; pl.z = p.z - f.z * 30; // the hero (and the companion who follows) well behind the board pl.y = tf.heightAt(pl.x, pl.z) + 0.1;
      tf.camAt([ex + f.z * 0.5, p.y + h + 0.1, ez - f.x * 0.5], [p.x, p.y + h, p.z]); // a little to one side
      await new Promise((r) => setTimeout(r, 3500));
    }, { p, f, d, h });
    await page.screenshot({ path: `${DIR}/world-w144-v1-sign-text-${shot}-956x440.png` });
  };
  const plq = q.plaqueAt[0]!;
  await look(plq, plq.face, 1.9, 0.86, 'plaque');
  const post = q.postAt.reduce((a, b) => (b.dirs.length > a.dirs.length ? b : a));
  const d0 = post.dirs[0]!;
  await look({ ...post, x: post.x + d0.x * 0.6, z: post.z + d0.z * 0.6 }, { x: d0.z, z: -d0.x }, 2.6, 1.75, 'post');
  await browser.close();
});
