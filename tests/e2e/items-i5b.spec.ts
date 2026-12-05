import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I5b at 956x440 with real CDP touches: next to a workbench, bag → a Masterwork axe → "Refit" → the variant overlay
 * (plain / swift / sturdy / steady with their trade-offs and cost) → Refit swift → the axe is swift, scrap + wood spent,
 * toast; then RU (language toggle by tap) → refit sturdy. Chromium/SwiftShader: browser correctness, not a phone.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
const S = (page: Page) => page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state);
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(120);
  await tap(cdp as never, await centerOf(page, sel), 70);
  await page.waitForTimeout(250);
}
const axe = (st: { inventory: { uid?: string; sg?: string; dur?: number }[] }) => st.inventory.find((r) => r.uid === 'e2e_rf_axe')!;
const qty = (st: { inventory: { id: string; qty: number; uid?: string }[] }, id: string) =>
  st.inventory.filter((r) => r.id === id && !r.uid).reduce((a, r) => a + r.qty, 0);

test('I5b: refit a crafted axe into a variant at a workbench (EN, then RU)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    const p = st.player.position;
    st.builds.push({ uid: 'e2e_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0 });
    st.inventory.push({ id: 'scrap', qty: 20 }, { id: 'wood', qty: 20 });
    st.inventory.push({ id: 'axe', qty: 1, g: 3, dur: 100, uid: 'e2e_rf_axe', by: 'Mira' });
  });
  await page.waitForTimeout(300);
  const s0 = await S(page);
  const scrap0 = qty(s0, 'scrap');
  const wood0 = qty(s0, 'wood');
  await tapSel(page, cdp, '[data-act="bag"]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.panel === 'inventory');
  const idx = s0.inventory.findIndex((r: { uid?: string }) => r.uid === 'e2e_rf_axe');
  await tapSel(page, cdp, `[data-inv="${idx}"]`);
  await expect(page.locator('[data-items-card] [data-items-refit]')).toBeVisible();
  await tapSel(page, cdp, '[data-items-card] [data-items-refit]');
  await expect(page.locator('[data-items-refitbox]')).toBeVisible();
  await expect(page.locator('#itemsOv h3')).toHaveText('Refit at the workbench');
  await expect(page.locator('.rf-opt')).toHaveCount(4);
  await expect(page.locator('.rf-opt[data-rf="swift"]')).toContainText('+12%');
  await expect(page.locator('.rf-opt[data-rf="swift"]')).toContainText('−25%');
  await expect(page.locator('.rf-opt[data-rf="plain"]')).toContainText('now');
  await page.screenshot({ path: 'docs/shots/items-i5b-refit-en-956x440.png' });
  await tapSel(page, cdp, '.rf-opt[data-rf="swift"] [data-items-refit-ok]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.inventory.some((r: { uid?: string; sg?: string }) => r.uid === 'e2e_rf_axe' && r.sg === 'swift'), null, { timeout: 10_000 });
  let st = await S(page);
  expect(qty(st, 'scrap')).toBe(scrap0 - 3);
  expect(qty(st, 'wood')).toBe(wood0 - 2);
  expect(axe(st).dur).toBe(75); // 100/150 of a Masterwork axe → the same share of the swift max 113, rounded down
  expect(await page.evaluate(() => document.body.innerText)).toMatch(/Refitted: .* is now swift/);
  await expect(page.locator('.rf-opt[data-rf="swift"]')).toContainText('now');
  await tapSel(page, cdp, '[data-items-close]');
  // RU: the card shows the variant chip; refit sturdy through the same overlay
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await tapSel(page, cdp, '[data-act="bag"]');
  const i2 = (await S(page)).inventory.findIndex((r: { uid?: string }) => r.uid === 'e2e_rf_axe');
  await tapSel(page, cdp, `[data-inv="${i2}"]`);
  await expect(page.locator('[data-items-card] [data-items-sg]')).toHaveText('Быстрый');
  await page.evaluate(() => document.querySelector('[data-items-card]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/shots/items-i5b-card-ru-956x440.png' });
  await tapSel(page, cdp, '[data-items-card] [data-items-refit]');
  await expect(page.locator('#itemsOv h3')).toHaveText('Перековка на верстаке');
  await page.screenshot({ path: 'docs/shots/items-i5b-refit-ru-956x440.png' });
  await tapSel(page, cdp, '.rf-opt[data-rf="sturdy"] [data-items-refit-ok]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.inventory.some((r: { uid?: string; sg?: string }) => r.uid === 'e2e_rf_axe' && r.sg === 'sturdy'), null, { timeout: 10_000 });
  st = await S(page);
  expect(axe(st)).toMatchObject({ sg: 'sturdy', by: 'Mira' });
  expect(await page.evaluate(() => document.body.innerText)).toMatch(/Перековано: .* теперь прочный/);
  await browser.close();
});
