import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';
import type { GameState } from '../../shared/types';

test('backpack opens worn and broken equipment cards on touch', async () => {
  test.setTimeout(150_000);
  const { page, browser } = await launch({ width: 956, height: 440 });
  try {
    await page.evaluate(() => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as unknown as { __tf: { state: GameState; command: (cmd: unknown) => void } }).__tf;
      tf.state.inventory.splice(0, tf.state.inventory.length,
        { id: 'axe', qty: 1 }, { id: 'trail_boots', qty: 1, uid: 'i501', g: 4, dur: 0 },
        { id: 'wood', qty: 3 }, { id: 'axe', qty: 1, uid: 'i502', g: 2, dur: 7 });
      tf.state.toolDurability.axe = 42;
      tf.command({ type: 'openPanel', panel: 'inventory' });
    });
    const cell = (index: number) => page.locator('#panel [data-inv="' + index + '"]');
    const boots = cell(1).getByRole('img');
    await expect(boots).toHaveCSS('width', '30px');
    await expect(boots).toHaveCSS('height', '30px');
    await expect(boots).toHaveAccessibleName(/Legendary|Легендарное/);
    // Decode the actual URL used by the rendered cell (also catches a bad Pages base path).
    const size = await boots.evaluate(async el => {
      const url = getComputedStyle(el).backgroundImage.match(/^url\("(.*)"\)$/)?.[1];
      if (!url) throw new Error('Equipment atlas is absent');
      const img = new Image();
      img.src = url;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    expect(size).toEqual([480, 384]);
    await cell(1).tap();
    const card = page.locator('#panel .inv-card');
    await expect(card).toContainText(/0\/175.*(Broken|Сломано)/);
    await expect(card.locator('.ic-ico .gi')).toHaveCSS('width', '38px');
    await cell(0).tap();
    await expect(card).toContainText('42/100');
    await expect(card.locator('meter')).toHaveAttribute('value', '42');
    await cell(3).tap();
    await expect(card).toContainText('7/130');
    await expect(card.locator('meter')).toHaveAttribute('value', '7');
    await cell(2).tap();
    await expect(card.locator('meter')).toHaveCount(0);
    await expect(cell(2).locator('img[data-gi="wood"]')).toBeVisible();
  } finally {
    await browser.close();
  }
});
