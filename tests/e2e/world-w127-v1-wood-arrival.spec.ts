import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W127 V1-WOOD-ARRIVAL: on the family (v1) world, walking into a named wood (W126) the first time shows the
 * region card (T-33 T33f) with the wood's name and its line; leaving and coming back shows only the name chip. RU and
 * EN. 956x440 touch, SwiftShader (a few frames a second here: the card decides every 10th frame, so the waits are long). Shots: docs/shots/world-w127-v1-wood-arrival-956x440.png (EN), …-ru-… (RU).
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Card = { region: string | null; shown: string; cards: number; chips: number; text: string };
type Wood = { id: string; name: [string, string]; x: number; z: number; cells: number };

async function open(page: Page, lang: string): Promise<Wood> {
  await page.goto(APP + `?world=1&bgfast=1&jac=0&lang=${lang}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.dialog = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
  await page.waitForFunction(() => ((window as unknown as { __tfV1Country?: { colliders(): number } }).__tfV1Country?.colliders() ?? 0) > 0, null, { timeout: 60_000 });
  const w = await page.evaluate(() => {
    const st = (window as unknown as { __tf: TF }).__tf.state;
    return (window as unknown as { __tfV1Woodland: { named(st: unknown): Wood[] } }).__tfV1Woodland.named(st);
  });
  expect(w.length).toBeGreaterThan(0);
  return w[0]!;
}

async function standAt(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(([x, z]) => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const p = tf.state.player.position;
    p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
    tf.camAt(null);
  }, [x, z]);
}

/** The camp: never in a named wood (W126 names no wood near it). */
async function standAtCamp(page: Page): Promise<void> {
  const c = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.camp as { x: number; z: number });
  await standAt(page, c.x + 12, c.z + 12);
}

test('W127: walking into a named wood on the family world shows its card, then its chip', async () => {
  test.setTimeout(360_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  for (const lang of ['en', 'ru'] as const) {
    const page = await (await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true })).newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const w = await open(page, lang);
    const name = lang === 'ru' ? w.name[0] : w.name[1];
    // wait out the card's start delay outside any wood, then walk in
    await standAtCamp(page);
    await page.waitForTimeout(5000);
    await standAt(page, w.x, w.z);
    await page.waitForFunction(() => (window as unknown as { __tfRegionCard: Card }).__tfRegionCard.shown === 'card', null, { timeout: 40_000 });
    const card = await page.evaluate(() => ({ ...(window as unknown as { __tfRegionCard: Card }).__tfRegionCard }));
    console.log('W127', lang, JSON.stringify({ wood: w, card }));
    expect(card.region).toBe(w.id);
    expect(card.text).toContain(name);
    expect(card.text.length).toBeGreaterThan(name.length + 6); // the line is there too
    await page.waitForTimeout(800); // the fade-in
    await page.screenshot({ path: `docs/shots/world-w127-v1-wood-arrival${lang === 'ru' ? '-ru' : ''}-956x440.png` });
    // out of the wood and back in: only the chip now
    await page.waitForFunction(() => (window as unknown as { __tfRegionCard: Card }).__tfRegionCard.shown === '', null, { timeout: 40_000 });
    await standAtCamp(page);
    await page.waitForFunction(() => (window as unknown as { __tfRegionCard: Card }).__tfRegionCard.region === null, null, { timeout: 40_000 });
    await standAt(page, w.x, w.z);
    await page.waitForFunction(() => (window as unknown as { __tfRegionCard: Card }).__tfRegionCard.shown === 'chip', null, { timeout: 40_000 });
    const again = await page.evaluate(() => ({ ...(window as unknown as { __tfRegionCard: Card }).__tfRegionCard }));
    expect(again.cards).toBe(1);
    expect(again.chips).toBe(1);
    expect(errors).toEqual([]);
    await page.context().close();
  }
  await browser.close();
});
