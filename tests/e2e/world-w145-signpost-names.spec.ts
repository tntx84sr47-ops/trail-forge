import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W145 SIGNPOST-NAMES: the fast-travel signposts' arrow boards (camp and every village) carry their destination's
 * name and distance, carved on both faces, in the player's language (repainted after the language button). Family (v1)
 * world close-up of the camp post, EN then RU; a v2 world's posts are named too. 956x440 touch, SwiftShader.
 * Shots: docs/shots/world-w145-signpost-names-{en,ru}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Qa = { posts: number; boards: number; texts: string[]; locale: string; paints: number; atlas: { W: number; H: number }; at: { id: string; x: number; z: number; y: number; yaws: number[] }[] };

const qa = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfSignpostNames: Qa }).__tfSignpostNames)) as Qa);

async function open(world: number) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
  await page.goto(APP + `?world=${world}&bgfast=1&jac=0&lang=en`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfSignpostNames?: Qa }).__tfSignpostNames?.paints ?? 0) > 0, null, { timeout: 120_000 });
  return { browser, page };
}

test('W145: the signposts name where their boards point, EN then RU; v2 too', async () => {
  test.setTimeout(480_000);
  const { browser, page } = await open(1);
  const en = await qa(page);
  console.log('W145 v1', JSON.stringify({ posts: en.posts, boards: en.boards, atlas: en.atlas, texts: en.texts.slice(0, 6) }));
  expect(en.posts).toBeGreaterThan(1);
  expect(en.boards).toBe(en.at.reduce((n, a) => n + a.yaws.length, 0));
  expect(en.texts.length).toBe(en.boards);
  for (const t of en.texts) expect(t).toMatch(/^.+ (\d+0 m|\d+\.\d km)$/);
  const camp = en.at.find((a) => a.id === 'camp')!;
  // the camp post from the side of its top board, eyes level with the boards
  const look = async (shot: string) => {
    await page.evaluate(async (p) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
      const plate = document.getElementById('tf-hero-plate');
      if (plate) plate.style.visibility = 'hidden';
      const yaw = p.yaws[0]!, bx = Math.sin(yaw), bz = Math.cos(yaw); // along the top board
      const nx = bz, nz = -bx; // square to it
      const mx = p.x + bx * 0.8, mz = p.z + bz * 0.8;
      const ex = mx + nx * 3.0 + bx * 0.4, ez = mz + nz * 3.0 + bz * 0.4;
      const pl = tf.state.player.position;
      pl.x = mx - nx * 30; pl.z = mz - nz * 30; pl.y = tf.heightAt(pl.x, pl.z) + 0.1;
      tf.camAt([ex, p.y + 2.1, ez], [mx, p.y + 1.95, mz]);
      await new Promise((r) => setTimeout(r, 3500));
    }, camp);
    await page.screenshot({ path: `docs/shots/world-w145-signpost-names-${shot}-956x440.png` });
  };
  await look('en');
  await page.evaluate(() => (document.querySelector('[data-act="lang"]') as HTMLButtonElement).click());
  await page.waitForFunction(() => (window as unknown as { __tfSignpostNames: Qa }).__tfSignpostNames.locale === 'ru', null, { timeout: 30_000 });
  const ru = await qa(page);
  console.log('W145 RU', JSON.stringify(ru.texts.slice(0, 6)), 'paints', ru.paints);
  for (const t of ru.texts) expect(t).toMatch(/^.+ (\d+0 м|\d+,\d км)$/);
  expect(ru.paints).toBeGreaterThan(en.paints);
  await look('ru');
  await browser.close();
  // a v2 world: its posts are named too
  const v2 = await open(2);
  const q2 = await qa(v2.page);
  console.log('W145 v2', JSON.stringify({ posts: q2.posts, boards: q2.boards, texts: q2.texts.slice(0, 4) }));
  expect(q2.boards).toBeGreaterThan(0);
  expect(q2.texts.length).toBe(q2.boards);
  await v2.browser.close();
});
