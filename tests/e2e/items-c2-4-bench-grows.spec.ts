import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS C2-4 at 956x440 (SwiftShader: layout only, no phone claim): a tanning rack + grindstone beside the bench and a campfire show
 * «⚙ +8 %» for planks (rack 5 + campfire 3; the grindstone does not fit planks) in the craft sheet queue label; the three new pieces are in the build menu with RU/EN names.
 */
type G = { state: any; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('C2-4: the workbench grows — chip in the craft sheet (956x440)', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: G }).__tf;
    const p = tf.state.player.position;
    const b = (id: string, dx: number, dz = 0) => tf.state.builds.push({ uid: 'e' + id, id, mat: 'wood', x: p.x + dx, y: p.y, z: p.z + dz, rot: 0 });
    b('workbench', 2);
    b('tanning_rack', 2.5, 1);
    b('grindstone', 3); // fits tools / weapons, not planks: must not count
    b('campfire', 3, -2);
    tf.state.inventory.push({ id: 'wood', qty: 20 }, { id: 'fiber', qty: 6 });
    tf.command({ type: 'craftQueue', recipeId: 'craft_plank', qty: 4 });
    tf.command({ type: 'openPanel', panel: 'craft' });
  });
  const chip = page.locator('.craft-sheet [data-grows]');
  await expect(chip).toHaveText(/\+8 %/, { timeout: 15_000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-c2-4-bench-grows-956x440.png' });
  const names = await page.evaluate(async () => {
    const m = await import('/src/i18n/index.ts');
    return ['vice', 'grindstone', 'tanning_rack'].map((k) => m.t('bld.' + k));
  });
  expect(names.join('|')).not.toMatch(/bld\./);
  expect(errs).toEqual([]);
  await browser.close();
});
