/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W55 (S-b65212b): the child has no minimap, only the 🗺️ button — a tiny 🐴 badge on it says the tamed horse is
 * far (beyond 180 m); close by, no badge. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-w55-kid-map-horse-956x440.png
 */
test('child 🗺️ button: 🐴 badge when the horse is far', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?gpu=1&world=2');
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 120_000 });
  const ok = await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.command({ type: 'setChildMode', on: true });
    const h = tf.state.horses[0];
    if (!h) return false;
    h.tamed = true;
    const p = tf.state.player.position;
    const hold = () => {
      h.x = p.x + 300;
      h.z = p.z;
      (window as any).__w55 = requestAnimationFrame(hold);
    };
    hold();
    return true;
  });
  expect(ok, 'the world has a horse').toBe(true);
  const badge = page.locator('#mapV2Open .tf-map-horse-badge');
  await expect(badge).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('#mapV2Open')).toHaveAttribute('data-face', 'far');
  await page.addStyleTag({ content: '#storyCard, #storyPrompt, .story-card, .tf-region-card, [class*=q1-] { display: none !important }' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/world-w55-kid-map-horse-956x440.png' });
  await page.evaluate(() => {
    cancelAnimationFrame((window as any).__w55);
    const s = (window as any).__tf.state;
    const h = s.horses.find((x: any) => x.tamed);
    h.x = s.player.position.x + 30;
    h.z = s.player.position.z;
  });
  await expect(badge).toHaveCount(0, { timeout: 10_000 });
  await expect(page.locator('#mapV2Open')).toHaveText('🗺️');
  await browser.close();
});
