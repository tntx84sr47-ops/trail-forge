import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * (base: items-ie5-crossbow.spec.ts) ITEMS I-E9 at 956x440 touch: in a Hardcore world with a workbench and a furnace the
 * craft window lists Crossbow bolts (own icon, RU/EN name) and one craft makes 6 bolts; a Family world does not list them.
 * Shots: docs/shots/items-ie9-bolt-{en,ru}-956x440.png.
 */
type G = { state: any; command(c: unknown): boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('I-E9: crossbow bolts in the Hardcore craft window only', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const open = async (hardcore: boolean, fresh: boolean) => {
    await page.evaluate(
      ([hc, fr]) => {
        const tf = (window as unknown as { __tf: G }).__tf;
        document.getElementById('tutSkip')?.click();
        const st = tf.state;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        st.familyMode = !hc;
        st.parental = { ...(st.parental || {}), hardcoreUnlocked: hc };
        const p = st.player.position;
        for (const h of st.horses ?? []) if (Math.hypot(h.x - p.x, h.z - p.z) < 40) h.x += 80;
        st.builds = st.builds.filter((b: { uid: string }) => !String(b.uid).startsWith('ie9_'));
        st.builds.push({ uid: 'ie9_wb', id: 'workbench', mat: 'wood', x: p.x + 1.5, y: p.y, z: p.z, rot: 0 });
        st.builds.push({ uid: 'ie9_fu', id: 'furnace', mat: 'stone', x: p.x - 1.5, y: p.y, z: p.z, rot: 0 });
        if (!st.unlockedRecipes.includes('craft_crossbow_bolt')) st.unlockedRecipes.push('craft_crossbow_bolt');
        if (fr) st.inventory = [{ id: 'wood', qty: 3 }, { id: 'rivet', qty: 3 }, { id: 'fiber', qty: 3 }];
        tf.command({ type: 'closePanel' });
        tf.command({ type: 'openPanel', panel: 'craft' });
      },
      [hardcore, fresh],
    );
    await page.waitForSelector('.craft-sheet', { timeout: 10_000 });
  };
  await open(false, true);
  await expect(page.locator('.craft-sheet [data-rid="craft_crossbow_bolt"]')).toHaveCount(0);
  await open(true, true);
  await page.locator('#panel [data-ctab="weapons"]').click({ timeout: 15_000 }); // next to the crossbow and arrows
  const card = page.locator('.craft-sheet [data-rid="craft_crossbow_bolt"]').first();
  await card.scrollIntoViewIfNeeded();
  await card.click({ timeout: 10_000 });
  await expect(page.locator('.craft-sheet .cs-title')).toContainText('Crossbow bolt');
  await page.screenshot({ path: 'docs/shots/items-ie9-bolt-en-956x440.png' });
  await page.locator('.craft-sheet [data-make]').click({ timeout: 10_000 });
  await page.evaluate(() => {
    const q = (window as unknown as { __tf: G }).__tf.state.craftQueue as { progress: number; duration: number }[];
    if (q[0]) q[0].progress = Math.max(q[0].progress, q[0].duration - 0.2);
  });
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __tf: G }).__tf.state.inventory.filter((r: { id: string }) => r.id === 'crossbow_bolt').reduce((a: number, r: { qty: number }) => a + r.qty, 0)), { timeout: 30_000 })
    .toBe(6);
  await page.locator('[data-act="lang"]').click({ force: true }).catch(() => undefined);
  await open(true, false);
  await page.locator('#panel [data-ctab="weapons"]').click({ timeout: 15_000 });
  await page.locator('.craft-sheet [data-rid="craft_crossbow_bolt"]').first().click({ timeout: 10_000 });
  await expect(page.locator('.craft-sheet .cs-title')).toContainText('Арбалетный болт');
  await page.screenshot({ path: 'docs/shots/items-ie9-bolt-ru-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
