import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * GFX-4 loot glow at 956x440 on the iPhone path (iPhone UA = composer off, ?gpu=1 = no software LITE art): a plain pile and
 * five piles holding a unique bow of every grade (Standard … Legendary) lie in a row in the open; the rings take the item-UI
 * grade colours and Superior / Masterwork / Legendary send up a light beam. Noon and dusk shots go to docs/shots.
 * SwiftShader renders it: colours are right, speed is not a phone claim.
 */
const VP = { width: 956, height: 440 };
const IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
type TF = { state: any; scene: any; heightAt(x: number, z: number): number; sceneInfo(): any; command(c: unknown): void; camAt(eye: number[], at: number[]): void; goCamp(): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('GFX-4: loot glow — grade rings for unique items, light beams from Superior up', async () => {
  test.setTimeout(300_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: VP, hasTouch: true, isMobile: true, userAgent: IPHONE_UA });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: TF }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) gate.hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    tf.command({ type: 'setQuality', q: 'high' });
    const st = tf.state;
    st.weather = 'clear';
    const p = st.player.position;
    p.x = 243;
    p.z = -195;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    // a row of piles 6 m ahead (+x): plain wood, then a unique bow of grade 0..4
    const drops = (st.drops ??= []);
    const rows: (number | null)[] = [null, 0, 1, 2, 3, 4];
    rows.forEach((g, i) => {
      const x = p.x + 6, z = p.z - 5 + i * 2;
      const y = tf.heightAt(x, z) + 0.15;
      const d: Record<string, unknown> = { id: `gfx4_${i}`, item: g === null ? 'wood' : 'bow', qty: 1, x, y, z, fx: x, fy: y, fz: z, t: 1 };
      if (g !== null) d.row = { id: 'bow', qty: 1, g, dur: 50, uid: `gfx4u${i}` };
      drops.push(d);
    });
  });
  const look = (tod: number) =>
    page.evaluate((tt) => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      tf.state.timeOfDay = tt;
      document.querySelectorAll('.q1-scene,.q1-foot,#storyCard,.pwa-hint,#pwaHint').forEach((e) => e.remove());
      const p = tf.state.player.position;
      tf.camAt([p.x + 0.5, p.y + 2.6, p.z], [p.x + 6, p.y + 0.8, p.z]);
    }, tod);
  const out: Record<string, unknown> = {};
  for (const [name, tod] of [['noon', 0.5], ['dusk', 0.74]] as const) {
    await look(tod);
    await page.waitForTimeout(2500);
    await look(tod);
    await page.waitForTimeout(300);
    await look(tod);
    await page.screenshot({ path: `docs/shots/gfx4-loot-glow-${name}-956x440.png` });
    out[name] = await page.evaluate(() => {
      const tf = (window as unknown as { __tf: TF }).__tf;
      const rings: Record<string, string> = {};
      const beams: Record<string, number> = {};
      tf.scene.traverse((o: { name: string; userData: { lootGrade?: number }; material?: { color: { getHexString(): string } }; scale: { y: number }; parent: unknown }) => {
        if (o.name === 'loot-ring') rings[String(o.userData.lootGrade)] = o.material!.color.getHexString();
        if (o.name === 'loot-beam') beams[String(o.userData.lootGrade)] = +o.scale.y.toFixed(2);
      });
      return { rings, beams, piles: (tf.state.drops ?? []).filter((d: { id: string }) => d.id.startsWith('gfx4_')).length };
    });
  }
  await browser.close();
  console.log('[GFX-4]', JSON.stringify(out));
  const noon = out.noon as { rings: Record<string, string>; beams: Record<string, number>; piles: number };
  expect(noon.piles).toBe(6);
  expect(noon.rings).toMatchObject({ '-1': 'fff1b0', '0': 'a49d88', '1': '8db789', '2': '82b9d7', '3': 'c2a1dc', '4': 'e8bd68' });
  expect(Object.keys(noon.beams).sort()).toEqual(['2', '3', '4']);
  expect(noon.beams['4']).toBeGreaterThan(noon.beams['2']!);
});
