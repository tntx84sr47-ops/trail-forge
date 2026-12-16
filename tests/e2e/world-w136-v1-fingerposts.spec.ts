import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W136 V1-FINGERPOSTS: on the family (v1) world a fingerpost at the camp crossroads points down each footpath to
 * every village (then the lake) with the distance, and a sign at each village's path exits points to the camp or the
 * neighbour; switching RU/EN repaints them. 956x440 touch, SwiftShader. Shots: docs/shots/world-w136-v1-fingerposts-camp-956x440.png,
 * …-village-956x440.png (EN) and …-camp-ru-956x440.png (after the language button).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Post = { id: string; x: number; z: number; y: number; dirs: { x: number; z: number }[] };
type Qa = { signs: number; posts: number; arms: number; texts: string[]; locale: string; paints: number; postAt: Post[] };

const qa = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns)) as Qa);

/** Square to the post's first arm, `back` metres off, at eye height: the boards side-on and their text in view. */
async function look(page: Page, s: Post, back: number, atY: number): Promise<void> {
  await page.evaluate(async ({ s, back, atY }) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
    const plate = document.getElementById('tf-hero-plate');
    if (plate) plate.style.visibility = 'hidden';
    const d = s.dirs[0]!, nx = -d.z, nz = d.x;
    const ex = s.x - nx * back + d.x * 0.6, ez = s.z - nz * back + d.z * 0.6;
    const p = tf.state.player.position;
    p.x = ex - nx * 13; p.z = ez - nz * 13; p.y = tf.heightAt(p.x, p.z) + 0.1; // the companion follows: both behind the camera
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.6, ez], [s.x + d.x * 0.6, s.y + atY, s.z + d.z * 0.6]);
    await new Promise((r) => setTimeout(r, 3500));
  }, { s, back, atY });
}

test('W136: fingerposts at the camp crossroads and the village exits (RU/EN)', async () => {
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
  await page.waitForFunction(() => ((window as unknown as { __tfTrailSigns?: Qa }).__tfTrailSigns?.posts ?? 0) > 0, null, { timeout: 90_000 });
  const en = await qa(page);
  const villages: { id: string; en: string }[] = await page.evaluate(() =>
    (window as unknown as { __tf: TF }).__tf.state.villages.map((v: { id: string; name: { en: string } }) => ({ id: v.id, en: v.name.en })));
  console.log('W136 EN', JSON.stringify({ posts: en.posts, arms: en.arms, texts: en.texts, locale: en.locale }));
  expect(en.locale).toBe('en');
  expect(en.postAt.length).toBe(en.posts);
  const camp = en.postAt.find((p) => p.id === 'post:camp')!;
  expect(camp.dirs.length).toBeGreaterThan(1);
  // every village is named on some board, with metres
  for (const v of villages) expect(en.texts.some((t) => t.startsWith(`${v.en} `))).toBe(true);
  for (const t of en.texts) expect(t).toMatch(/^[A-Za-z ]+ \d+ m$/);
  await look(page, camp, 4.6, 1.45);
  await page.screenshot({ path: 'docs/shots/world-w136-v1-fingerposts-camp-956x440.png' });
  const vill = en.postAt.filter((p) => p.id !== 'post:camp').sort((a, b) => b.dirs.length - a.dirs.length)[0]!;
  await look(page, vill, 3.8, 1.3);
  await page.screenshot({ path: 'docs/shots/world-w136-v1-fingerposts-village-956x440.png' });
  // the language button: the boards repaint in Russian
  await page.evaluate(() => (document.querySelector('[data-act="lang"]') as HTMLButtonElement).click());
  await look(page, camp, 4.6, 1.45);
  await page.waitForFunction(() => (window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns.locale === 'ru', null, { timeout: 30_000 });
  await look(page, camp, 4.6, 1.45);
  const ru = await qa(page);
  console.log('W136 RU', JSON.stringify({ locale: ru.locale, paints: ru.paints }));
  expect(ru.paints).toBe(en.paints + 1);
  await page.screenshot({ path: 'docs/shots/world-w136-v1-fingerposts-camp-ru-956x440.png' });
  await browser.close();
});
