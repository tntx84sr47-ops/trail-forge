import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * ITEMS I-E5 at 956x440 touch: in a Hardcore world with a workbench and a furnace the craft window lists the Crossbow
 * (own icon, RU/EN name) and makes a graded crossbow; a Family world does not list it.
 * Shots: docs/shots/items-ie5-crossbow-{en,ru}-956x440.png.
 */
type G = { state: any; command(c: unknown): boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('I-E5: crossbow in the Hardcore craft window only', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const open = async (hardcore: boolean) => {
    await page.evaluate((hc) => {
      const tf = (window as unknown as { __tf: G }).__tf;
      document.getElementById('tutSkip')?.click();
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      st.familyMode = !hc;
      st.parental = { ...(st.parental || {}), hardcoreUnlocked: hc };
      const p = st.player.position;
      for (const h of st.horses ?? []) if (Math.hypot(h.x - p.x, h.z - p.z) < 40) h.x += 80; // WORLD lead chips off the sheet
      st.builds = st.builds.filter((b: { uid: string }) => !String(b.uid).startsWith('ie5_'));
      st.builds.push({ uid: 'ie5_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0 });
      st.builds.push({ uid: 'ie5_fu', id: 'furnace', mat: 'stone', x: p.x - 1.5, y: p.y, z: p.z, rot: 0 });
      if (!st.unlockedRecipes.includes('craft_crossbow')) st.unlockedRecipes.push('craft_crossbow');
      st.inventory = [{ id: 'plank', qty: 4 }, { id: 'iron_rod', qty: 2 }, { id: 'strap', qty: 2 }, { id: 'thread', qty: 4 }];
      tf.command({ type: 'closePanel' });
      tf.command({ type: 'openPanel', panel: 'craft' });
    }, hardcore);
    await page.waitForSelector('.craft-sheet', { timeout: 10_000 });
  };
  await open(false);
  await expect(page.locator('.craft-sheet [data-rid="craft_crossbow"]')).toHaveCount(0);
  await open(true);
  const card = page.locator('.craft-sheet [data-rid="craft_crossbow"]').first();
  await card.scrollIntoViewIfNeeded();
  await card.click({ timeout: 10_000 });
  await expect(page.locator('.craft-sheet .cs-title')).toContainText('Crossbow');
  await expect(page.locator('.craft-sheet [data-craft-quality]')).toHaveCount(1);
  await page.screenshot({ path: 'docs/shots/items-ie5-crossbow-en-956x440.png' });
  await page.locator('.craft-sheet [data-make]').click({ timeout: 10_000 });
  // S-59456e1: main.ts clamps a frame to 0.05 s, so at headless ~3 fps the 8 s craft took ~50 s of wall time (> the poll).
  // Skip to the job's last moment; the real queue still finishes it (graded crossbow with a uid).
  await page.evaluate(() => {
    const q = (window as unknown as { __tf: G }).__tf.state.craftQueue as { progress: number; duration: number }[];
    if (q[0]) q[0].progress = Math.max(q[0].progress, q[0].duration - 0.2);
  });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.inventory.some((r: { id: string; uid?: string }) => r.id === 'crossbow' && !!r.uid)), { timeout: 30_000 })
    .toBe(true);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await open(true);
  await page.locator('.craft-sheet [data-rid="craft_crossbow"]').first().click({ timeout: 10_000 });
  await expect(page.locator('.craft-sheet .cs-title')).toContainText('Арбалет');
  await page.screenshot({ path: 'docs/shots/items-ie5-crossbow-ru-956x440.png' });
  await browser.close();
});
