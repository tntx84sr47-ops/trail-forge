import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-E3 / I-E4 at 956x440 touch: the craft window's needs list shows, for a graded output (axe), the most likely grade with
 * its chance and the bench condition; a worn bench turns the row red with «repair the bench», and a fresh bench raises the
 * odds. Plain recipes (plank) get no row. Tap on the row opens the exact odds screen; kid mode shows stars, no percentages (I-E4); the odds screen's «Repair the bench» opens the repair view on that bench (I-E6).
 * Shots: docs/shots/items-ie3-craft-quality-{en,ru}-956x440.png, items-ie4-odds-from-craft / items-ie4-kid-stars-956x440.png.
 */
type G = { state: any; command(c: unknown): void }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('I-E3: craft window shows likely grade + bench condition', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const open = async (sdur: number, rid: string) => {
    await page.evaluate(
      ([sd, r]) => {
        const tf = (window as unknown as { __tf: G }).__tf;
        document.getElementById('tutSkip')?.click();
        const st = tf.state;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        const p = st.player.position;
        // no horse in reach: WORLD's lead chips would sit over the needs list (reported in coord/inbox-claude.md)
        for (const h of st.horses ?? []) if (Math.hypot(h.x - p.x, h.z - p.z) < 40) h.x += 80;
        st.builds = st.builds.filter((b: { uid: string }) => b.uid !== 'ie3_wb');
        st.builds.push({ uid: 'ie3_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0, sdur: sd });
        if (!st.unlockedRecipes.includes(r)) st.unlockedRecipes.push(r);
        st.inventory = [{ id: 'wood', qty: 40 }, { id: 'stone', qty: 40 }, { id: 'fiber', qty: 20 }];
        tf.command({ type: 'closePanel' });
        tf.command({ type: 'openPanel', panel: 'craft' });
      },
      [sdur, rid] as const,
    );
    await page.locator('.craft-sheet [data-ctab="all"]').click({ timeout: 10_000 }); // LEAD #958 opens on "Can make"
    await page.locator(`.craft-sheet [data-rid="${rid}"]`).first().click({ timeout: 10_000 });
  };
  await open(20, 'craft_plank');
  await expect(page.locator('.craft-sheet [data-craft-quality]')).toHaveCount(0);
  await open(20, 'craft_axe');
  const row = page.locator('.craft-sheet [data-craft-quality]');
  await expect(row).toHaveCount(1);
  await expect(row).toHaveClass(/no/);
  await expect(row).toContainText(/Likely: \S+ ›\d+%/);
  await expect(row).toContainText(/repair it/);
  await expect(row).toContainText('🛠 bench 20%');
  const worn = await row.getAttribute('data-craft-quality');
  await open(100, 'craft_axe');
  await expect(row).toHaveClass(/ok/);
  await expect(row).toContainText('🛠 bench 100%');
  await expect(row).not.toContainText(/repair it/);
  expect(Number(await row.getAttribute('data-craft-quality'))).toBeGreaterThanOrEqual(Number(worn));
  await open(20, 'craft_axe');
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ie3-craft-quality-en-956x440.png' });
  // I-E4: the row opens the exact odds screen
  await row.tap();
  await expect(page.locator('#itemsOv')).toBeVisible();
  await expect(page.locator('#itemsOv [data-odds="craft_axe"]')).toBeInViewport();
  await page.screenshot({ path: 'docs/shots/items-ie4-odds-from-craft-956x440.png' });
  // I-E6: the odds screen offers to repair the worn bench → the repair view with the bench selected
  const fix = page.locator('#itemsOv [data-items-repair="b:ie3_wb"]');
  await expect(fix).toContainText(/Repair the bench · 🛠 20%/);
  await fix.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: 'docs/shots/items-ie6-fix-bench-956x440.png' });
  await fix.tap();
  await expect(page.locator('#itemsOv .rp-row.on')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/items-ie6-repair-bench-956x440.png' });
  await page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.inventory.push({ id: 'scrap', qty: 4 }));
  await page.locator('#itemsOv [data-rp-confirm]').click({ timeout: 10_000 });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.builds.find((b: { uid: string }) => b.uid === 'ie3_wb')?.sdur))
    .toBe(100);
  await page.locator('#itemsOv [data-items-close]').first().click({ timeout: 5_000 }).catch(() => page.mouse.click(5, 435));
  // I-E4: kid mode — stars, no percentages
  await page.evaluate(() => ((window as unknown as { __tf: G }).__tf.state.childMode = true));
  await open(20, 'craft_axe');
  await expect(row).toContainText('⭐');
  await expect(row).not.toContainText('%');
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ie4-kid-stars-956x440.png' });
  await page.evaluate(() => ((window as unknown as { __tf: G }).__tf.state.childMode = false));
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await open(20, 'craft_axe');
  await expect(row).toContainText(/Вероятно: \S+ ›\d+%/);
  await row.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-ie3-craft-quality-ru-956x440.png' });
  await browser.close();
});
