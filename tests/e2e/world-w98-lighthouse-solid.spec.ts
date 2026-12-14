import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * WORLD W98 LIGHTHOUSE-SOLID (S-57fb35b) in the real client: on a new Florida v2 world the Warm Coast lighthouse tower is
 * solid — a hero put inside its foot is pushed out to the wall (tower radius 3.2 m + body 0.35 m) at the very site the
 * tower is drawn (GFX-LIGHTHOUSE __tfLighthouse.site), and stays there. 956x440 touch, SwiftShader (not an iPhone).
 * Shot: docs/shots/world-w98-lighthouse-solid-956x440.png (the hero against the tower foot).
 */
type TF = { state: any; heightAt(x: number, z: number): number; command(c: unknown): void; camAt(eye: number[], at: number[]): void }; // eslint-disable-line @typescript-eslint/no-explicit-any
type Site = { x: number; y: number; z: number; face: number };

test('the lighthouse tower is solid for the player', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?world=2&jac=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.camAt, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#tf-region-card,#pwaHint{display:none!important}' });
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'newGame', mapId: 'florida', character: 'jacqueline' }));
  await page.waitForFunction(() => !!(window as unknown as { __tfLighthouse?: { site: Site | null } }).__tfLighthouse?.site, null, { timeout: 60_000 });
  const r = await page.evaluate(async () => {
    const tf = (window as unknown as { __tf: TF }).__tf;
    const s = (window as unknown as { __tfLighthouse: { site: Site } }).__tfLighthouse.site;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.42; }, 100);
    tf.state.player.mounted = false;
    const p = tf.state.player.position;
    // 1 m from the tower centre, on the lantern (door) side
    p.x = s.x + Math.sin(s.face) * 1; p.z = s.z + Math.cos(s.face) * 1; p.y = tf.heightAt(p.x, p.z) + 0.5;
    await new Promise((res) => setTimeout(res, 1500));
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    // and once more from the other side, nearly at the centre
    p.x = s.x - Math.sin(s.face) * 0.2; p.z = s.z - Math.cos(s.face) * 0.2;
    await new Promise((res) => setTimeout(res, 1500));
    const d2 = Math.hypot(p.x - s.x, p.z - s.z);
    // look at the hero standing at the foot of the tower (door side again)
    p.x = s.x + Math.sin(s.face) * 1; p.z = s.z + Math.cos(s.face) * 1;
    await new Promise((res) => setTimeout(res, 1200));
    const ex = s.x + Math.sin(s.face + 0.5) * 11, ez = s.z + Math.cos(s.face + 0.5) * 11;
    tf.camAt([ex, s.y + 4.5, ez], [p.x, s.y + 2.5, p.z]);
    return { d, d2, d3: Math.hypot(p.x - s.x, p.z - s.z) };
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/world-w98-lighthouse-solid-956x440.png' });
  console.log('W98', JSON.stringify(r));
  for (const d of [r.d, r.d2, r.d3]) {
    expect(d).toBeGreaterThanOrEqual(3.2 + 0.35 - 0.05);
    expect(d).toBeLessThan(4.5);
  }
  await browser.close();
});
