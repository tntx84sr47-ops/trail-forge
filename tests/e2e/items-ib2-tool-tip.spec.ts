import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT } from './helpers/touch';

/**
 * ITEMS I-B2 on a PC: hovering a tool shows its stat sheet — level and gathering speed, condition at every grade, and fight
 * stats only where the world fights (Hardcore). Shots: docs/shots/items-ib2-tooltip-1280x720.png (gentle), -hardcore- (Hardcore).
 */
test('I-B2: tool tooltip shows level, gathering speed, condition by grade and mode-aware fight stats', async () => {
  test.setTimeout(240_000);
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const tf = (window as any).__tf; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('rotateGate')?.setAttribute('hidden', '');
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.toolLevels = { ...(st.toolLevels || {}), axe: 3 };
    st.inventory = [{ id: 'axe', qty: 1, uid: 'u-axe-ib2', g: 3, dur: 50 }, { id: 'wood', qty: 10 }];
    tf.command({ type: 'openPanel', panel: 'inventory' });
  });
  const tip = page.locator('#tf-tip');
  const hover = async () => {
    await page.waitForSelector('[data-inv="0"]', { timeout: 15_000 });
    const b = (await page.locator('[data-inv="0"]').boundingBox())!;
    await page.mouse.move(b.x + 4, b.y + 4);
    await page.mouse.move(b.x + 12, b.y + 12);
    await expect(tip).toBeVisible();
  };
  await hover();
  await expect(tip).toContainText(/Level 3: speed ×\d/);
  await expect(tip).toContainText(/Condition by quality: \d+ \/ \d+ \/ \d+ \/ \d+ \/ \d+/);
  await expect(tip).not.toContainText(/damage/);
  await page.screenshot({ path: 'docs/shots/items-ib2-tooltip-1280x720.png' });

  await page.evaluate(() => {
    const st = (window as any).__tf.state; // eslint-disable-line @typescript-eslint/no-explicit-any
    st.familyMode = false;
    st.parental = { ...(st.parental || {}), hardcoreUnlocked: true };
  });
  await page.mouse.move(5, 5);
  await hover();
  await expect(tip).toContainText(/damage \d+ · reach [\d.]+ m/);
  await page.screenshot({ path: 'docs/shots/items-ib2-tooltip-hardcore-1280x720.png' });
  await browser.close();
});
