import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W141 V1-GIANT-PLAQUE: on the family (v1) world a small carved plaque on two legs stands by each old giant (W140
 * glade), across the trail's end from the log, turned to the way in: the giant's kind and its age, repainted in Russian
 * after the language button. 956x440 touch, SwiftShader. Shots: docs/shots/world-w141-v1-giant-plaque-{en,ru}-956x440.png.
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Plq = { id: string; x: number; z: number; y: number; face: { x: number; z: number }; rows: string[] };
type Qa = { locale: string; paints: number; plaques: number; plaqueAt: Plq[] };

const qa = (page: Page) => page.evaluate(() => JSON.parse(JSON.stringify((window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns)) as Qa);

test('W141: a plaque by the old giant names its kind and age, in EN then RU', async () => {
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
  const en = await qa(page);
  const trails = await page.evaluate(() => (window as unknown as { __tfWoodTrails: { trails: number } }).__tfWoodTrails.trails);
  console.log('W141 EN', JSON.stringify({ plaques: en.plaques, rows: en.plaqueAt.map((p) => p.rows.join(' · ')) }), 'trails', trails);
  expect(en.plaques).toBe(trails);
  expect(en.plaqueAt.length).toBe(en.plaques);
  for (const p of en.plaqueAt) {
    expect(p.rows[0]).toMatch(/^Old (oak|birch|pine|tree)$/);
    expect(p.rows[1]).toMatch(/^about \d+0 years old$/);
  }
  const pq = en.plaqueAt.find((q) => q.id === 'plaque:wood:Oak Wood') ?? en.plaqueAt[0]!;
  // the camera where a walker comes in along the trail, eyes at 1.5 m, looking at the board
  const look = async (shot: string) => {
    await page.evaluate(async (p) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      document.querySelectorAll('#tf-region-card,.q1-scene,.q1-foot,#storyCard,#pwaHint').forEach((e) => e.remove());
      const plate = document.getElementById('tf-hero-plate');
      if (plate) plate.style.visibility = 'hidden';
      const ex = p.x + p.face.x * 2.6 + p.face.z * 0.5, ez = p.z + p.face.z * 2.6 - p.face.x * 0.5;
      const h = tf.state.player.position;
      h.x = p.x - p.face.x * 14; h.z = p.z - p.face.z * 14; h.y = tf.heightAt(h.x, h.z) + 0.1; // behind the plaque, out of view
      tf.camAt([ex, tf.heightAt(ex, ez) + 1.45, ez], [p.x, p.y + 0.85, p.z]);
      await new Promise((r) => setTimeout(r, 3500));
    }, pq);
    await page.screenshot({ path: shot });
  };
  await look('docs/shots/world-w141-v1-giant-plaque-en-956x440.png');
  // the language button: the rows repaint in Russian
  await page.evaluate(() => (document.querySelector('[data-act="lang"]') as HTMLButtonElement).click());
  await page.waitForFunction(() => (window as unknown as { __tfTrailSigns: Qa }).__tfTrailSigns.locale === 'ru', null, { timeout: 30_000 });
  const ru = await qa(page);
  const r = ru.plaqueAt.find((q) => q.id === pq.id)!;
  console.log('W141 RU', JSON.stringify(r.rows), 'paints', ru.paints);
  expect(r.rows[0]).toMatch(/^Стар(ый дуб|ая берёза|ая сосна|ое дерево)$/);
  expect(r.rows[1]).toMatch(/^(ему|ей) около \d+0 лет$/);
  expect(r.rows[1]).toContain(pq.rows[1]!.replace(/\D/g, ''));
  await look('docs/shots/world-w141-v1-giant-plaque-ru-956x440.png');
  await browser.close();
});
