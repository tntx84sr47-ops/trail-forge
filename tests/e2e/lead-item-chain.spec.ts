/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD G-2 chain viewer: pick a plank in the bag → the item card has a closed «⛓ Chain» fold; open it → "Made from wood 1/1",
 *  the sawmill, and what a plank is used for. 956x440, RU and EN. NOT RUN in the authoring session (no Chromium: BLOCKED). */
for (const lang of ['en', 'ru'] as const) {
  test(`item card chain fold @956x440 ${lang}`, async () => {
    test.setTimeout(180_000);
    // the game reads its language only from localStorage tf.locale (the ?lang= param belongs to the labs), so set it and reload
    const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
    if (lang === 'ru') {
      await page.evaluate(() => localStorage.setItem('tf.locale', 'ru'));
      await page.reload({ waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
      await page.waitForTimeout(1200);
    }
    await page.evaluate(() => {
      const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
      tf.state.inventory.length = 0;
      tf.state.inventory.push({ id: 'plank', qty: 2 }, { id: 'wood', qty: 1 });
      tf.command({ type: 'openPanel', panel: 'inventory' });
    });
    await page.waitForTimeout(800);
    await page.evaluate(() => (document.querySelector('[data-inv="0"]') as HTMLElement).click());
    await page.waitForTimeout(300);
    const fold = page.locator('details.ch-card');
    await expect(fold).toHaveCount(1);
    await expect(fold).not.toHaveAttribute('open', '');
    await fold.locator('summary').click();
    await expect(fold).toContainText('1/1');
    await expect(fold).toContainText(lang === 'ru' ? 'лесопилка' : 'Sawmill');
    await expect(page.locator('[data-chain-make]')).toBeEnabled(); // plank ← wood, no far station
    const box = await fold.boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(956);
    await page.screenshot({ path: `docs/shots/lead-item-chain-${lang}-956x440.png` });
    await browser.close();
  });
}
