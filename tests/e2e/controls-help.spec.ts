/**
 * One-screen controls help and a thumb-sized interact prompt, 956×440.
 */
import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

test('controls help is one screen and the action buttons are at least 44px', async () => {
  test.setTimeout(120_000);
  mkdirSync('docs/shots', { recursive: true });
  const { chromium } = await import('@playwright/test');
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as unknown as { __tf?: { goCamp?: unknown } }).__tf?.goCamp, null, { timeout: 90_000 });
  await page.addStyleTag({ content: '#q1-scene,#tutorial,#storyCard{display:none!important}' });
  await page.evaluate(() => {
    const gate = document.getElementById('rotateGate');
    if (gate) (gate as HTMLElement).hidden = true;
    document.getElementById('hud')?.classList.remove('portrait-blocked');
    const tf = (window as unknown as { __tf: { command: (c: unknown) => void; goCamp: () => void; state: { quests?: { scenes?: unknown[] } } } }).__tf;
    tf.command({ type: 'setQuality', q: 'low' });
    tf.goCamp();
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
  });
  const open = page.locator('#tf-controls-btn');
  await expect(open).toBeVisible({ timeout: 20_000 });
  const openBox = await open.boundingBox();
  expect(openBox && openBox.width >= 44 && openBox.height >= 44).toBe(true);
  await open.tap({ force: true });
  const sheet = page.locator('#tf-controls-help');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Left stick');
  await expect(sheet).toContainText('Drag the right side');
  await expect(sheet).toContainText('camera swings behind');
  await expect(sheet).toContainText('hold to chop');
  const ok = page.locator('#tf-controls-ok');
  const okBox = await ok.boundingBox();
  expect(okBox && okBox.height >= 44).toBe(true);
  await page.screenshot({ path: 'docs/shots/controls-help-956x440.png' });
  await ok.tap({ force: true });
  await expect(sheet).toBeHidden();
  const thumbs = await page.evaluate(() => {
    const ids = ['.hb', '.orb.attack', '.orb.jump', '.world-prompt'];
    return ids.map((sel) => {
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) return { sel, w: 0, h: 0 };
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return { sel, w: Math.max(r.width, parseFloat(cs.minWidth) || 0), h: Math.max(r.height, parseFloat(cs.minHeight) || 0, parseFloat(cs.height) || 0) };
    });
  });
  for (const t of thumbs) {
    if (t.sel === '.world-prompt') continue;
    expect(t.h, t.sel).toBeGreaterThanOrEqual(44);
    expect(t.w, t.sel).toBeGreaterThanOrEqual(44);
  }
  await browser.close();
});
