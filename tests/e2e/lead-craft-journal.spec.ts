import { test, expect, chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { APP, SWIFT } from './helpers/touch';

/** LEAD T-46: a real craft writes the Crafting journal and the Skills window shows it as a closed fold with the first craft inside. EN + RU. */
for (const lang of ['en', 'ru'] as const) {
  test(`T-46 crafting journal fold in the Skills window (${lang})`, async () => {
    test.setTimeout(300_000);
    mkdirSync('docs/shots', { recursive: true });
    const browser = await chromium.launch({ headless: true, args: SWIFT });
    const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
    await context.addInitScript((l) => {
      try {
        localStorage.setItem('tf.locale', l);
      } catch {
        /* ignore */
      }
    }, lang);
    const page = await context.newPage();
    await page.goto(APP + '?gpu=1', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const gate = document.getElementById('rotateGate');
      if (gate) (gate as HTMLElement).hidden = true;
      document.getElementById('hud')?.classList.remove('portrait-blocked');
      const tf = (window as any).__tf;
      tf.command({ type: 'setQuality', q: 'low' });
      tf.goCamp();
      document.getElementById('tutSkip')?.click();
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      for (const id of ['log', 'wood', 'stone', 'fiber']) {
        const row = st.inventory.find((i: any) => i.id === id);
        if (row) row.qty += 40;
        else st.inventory.push({ id, qty: 40 });
      }
    });
    await page.waitForTimeout(1500);
    await page.evaluate(() => {
      const tf = (window as any).__tf;
      tf.command({ type: 'craft', recipeId: 'craft_plank' });
      tf.command({ type: 'openPanel', panel: 'skills' });
    });
    const fold = page.locator('.cj-fold');
    await expect(fold).toHaveCount(1, { timeout: 20_000 });
    expect(await fold.evaluate((el) => (el as HTMLDetailsElement).open)).toBe(false);
    await fold.locator('summary').click();
    await expect(fold.locator('[data-cj-item="plank"]')).toHaveCount(1);
    await fold.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/shots/lead-craft-journal-${lang}-956x440.png` });
    await browser.close();
  });
}
