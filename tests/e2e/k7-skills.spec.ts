import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';
import type { Page } from '@playwright/test';

async function reveal(page: Page, sel: string) {
  await page.evaluate((s) => document.querySelector(s)!.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(400);
}

test('K7: skills window from the menu; real taps spend points; family bonus shown', async () => {
  test.setTimeout(180_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    tf.game.state.vitals.level = 5;
    tf.game.state.skills.jacqueline.trader = 1;
  });
  await tap(cdp, await centerOf(page, '[data-act="menu"]'), 90);
  await page.waitForSelector('[data-m="skills"]', { timeout: 15_000 });
  await page.evaluate(() => document.querySelector('[data-m="skills"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(500);
  await tap(cdp, await centerOf(page, '[data-m="skills"]'), 90);
  await page.waitForSelector('.skill-card', { timeout: 15_000 });
  expect(await page.evaluate(() => document.querySelector('.skill-points')!.textContent)).toMatch(/4/);

  await reveal(page, '[data-skill="trader"]');
  await tap(cdp, await centerOf(page, '[data-skill="trader"]'), 90);
  await page.waitForFunction(() => (window as any).__tf.game.state.skills.hero.trader === 1, null, { timeout: 20_000 });
  await reveal(page, '[data-skill="farmer"]');
  await tap(cdp, await centerOf(page, '[data-skill="farmer"]'), 90);
  await page.waitForFunction(() => (window as any).__tf.game.state.skills.hero.farmer === 1, null, { timeout: 20_000 });
  const fam = await page.evaluate(() => document.querySelector('.skill-family')!.textContent);
  expect(fam).toMatch(/10%|15%/);
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'docs/shots/K7-skills-land.png' });
  await browser.close();
});
