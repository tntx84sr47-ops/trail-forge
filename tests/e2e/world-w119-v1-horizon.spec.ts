import { test, expect, chromium, type Page } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W119 V1-HORIZON in the real client: the family (v1) world gets LIVEOPS's three bands of distant hills (until
 * now v2 Moontrail only), their high side toward where the v1 land rises; v2 keeps its Ridge rule. 956x440 touch,
 * SwiftShader (not an iPhone). Shot: docs/shots/world-w119-v1-horizon-956x440.png (eye height at the camp).
 */
type TF = { state: any; heightAt(x: number, z: number): number; camAt(eye: number[] | null, at?: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type HZ = { on: boolean; visible: boolean; rings: number; ridgeAng: number };

async function open(page: Page, q: string): Promise<void> {
  await page.goto(APP + q + '&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    document.getElementById('tutSkip')?.click();
    const st = tf.state;
    setInterval(() => { st.quests.scenes.length = 0; if (st.story) st.story.card = null; st.weather = 'clear'; st.timeOfDay = 0.42; }, 100);
  });
}

test('W119: distant hills on the family world horizon, v2 unchanged', async () => {
  test.setTimeout(280_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await open(page, '?world=1&bgfast=1');
  await page.waitForFunction(() => (window as unknown as { __tfHorizon?: HZ }).__tfHorizon?.visible === true, null, { timeout: 60_000 });
  const v1 = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const hz = (window as unknown as { __tfHorizon: HZ }).__tfHorizon;
    const c = tf.state.camp;
    // look toward the high side, at eye height
    const a = hz.ridgeAng + 0.5;
    const ex = c.x + 8, ez = c.z + 8;
    tf.camAt([ex, tf.heightAt(ex, ez) + 1.7, ez], [ex + Math.sin(a) * 60, tf.heightAt(ex + Math.sin(a) * 60, ez + Math.cos(a) * 60) + 3, ez + Math.cos(a) * 60]);
    await new Promise((r) => setTimeout(r, 2500));
    return { ...hz, worldV: tf.state.worldV ?? 1 };
  });
  console.log('W119 v1', JSON.stringify(v1));
  expect(v1.worldV).toBe(1);
  expect(v1.rings).toBe(3);
  expect(v1.visible).toBe(true);
  await page.screenshot({ path: 'docs/shots/world-w119-v1-horizon-956x440.png' });
  await open(page, '?world=2&bgfast=1');
  await page.waitForFunction(() => (window as unknown as { __tfHorizon?: HZ }).__tfHorizon?.visible === true, null, { timeout: 60_000 });
  const v2 = await page.evaluate(() => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const hz = (window as unknown as { __tfHorizon: HZ }).__tfHorizon;
    const c = tf.state.camp;
    // GFX-HORIZON's own rule on v2: toward the Ridge centre (-650, -490)
    return { rings: hz.rings, ridgeAng: hz.ridgeAng, want: Math.atan2(-650 - c.x, -490 - c.z), worldV: tf.state.worldV };
  });
  console.log('W119 v2', JSON.stringify(v2));
  expect(v2.worldV).toBe(2);
  expect(v2.rings).toBe(3);
  expect(Math.abs(v2.ridgeAng - v2.want)).toBeLessThan(1e-9);
  expect(errors).toEqual([]);
  await browser.close();
});
