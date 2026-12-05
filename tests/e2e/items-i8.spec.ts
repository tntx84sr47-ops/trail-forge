import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I8 at 956x440 with real CDP touches: menu → Skills → the "Professions" section under the K7 cards shows five
 * professions with rank, progress and what the rank does; a reset of skill points keeps them. EN, then RU by tap.
 * Chromium/SwiftShader: browser correctness, not a phone.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => void }; // eslint-disable-line @typescript-eslint/no-explicit-any
async function tapSel(page: Page, cdp: unknown, sel: string) {
  await page.waitForSelector(sel, { timeout: 15_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp as never, await centerOf(page, sel), 80);
  await page.waitForTimeout(300);
}
async function openSkills(page: Page, cdp: unknown) {
  await tapSel(page, cdp, '[data-act="menu"]');
  await tapSel(page, cdp, '[data-m="skills"]');
  await page.waitForSelector('[data-items-profs]', { timeout: 15_000 });
}

test('I8: professions in the skills window (EN, then RU); reset keeps them', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as unknown as { __tf: TF }).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    tf.command({ type: 'openPanel', panel: null });
    st.vitals.level = 4;
    st.skills.hero.builder = 1;
    st.skills.hero.xp = { smith: 95, woodcutter: 300, miner: 20 };
  });
  await openSkills(page, cdp);
  await expect(page.locator('.prof-card')).toHaveCount(5);
  await expect(page.locator('.prof-card[data-prof="smith"]')).toContainText('rank 3/5');
  await expect(page.locator('.prof-card[data-prof="woodcutter"]')).toContainText('+25%');
  await expect(page.locator('.prof-card[data-prof="tailor"]')).toContainText('rank 0/5');
  await page.evaluate(() => document.querySelector('[data-items-profs]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-i8-professions-en-956x440.png' });
  await tapSel(page, cdp, '[data-reset]');
  await page.waitForFunction(() => (window as unknown as { __tf: TF }).__tf.state.skills.hero.builder === 0);
  const xp = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.skills.hero.xp);
  expect(xp).toEqual({ smith: 95, woodcutter: 300, miner: 20 });
  await expect(page.locator('.prof-card[data-prof="smith"]')).toContainText('rank 3/5');
  await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.command({ type: 'openPanel', panel: null }));
  await tapSel(page, cdp, '[data-act="lang"]');
  await openSkills(page, cdp);
  await expect(page.locator('[data-items-profs] h4')).toHaveText('Профессии (учатся делом)');
  await expect(page.locator('.prof-card[data-prof="smith"]')).toContainText('Кузнец · ранг 3/5');
  await page.evaluate(() => document.querySelector('[data-items-profs]')?.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-i8-professions-ru-956x440.png' });
  await browser.close();
});
