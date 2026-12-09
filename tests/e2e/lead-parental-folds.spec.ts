import { test, expect } from '@playwright/test';
import { launch, tap, centerOf, settled } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** S-79d10da: the Parental window is four folds (Profile and PIN open, the rest closed); a real tap on a summary opens it. */
test('parental window: four folds, only the first open, a tap opens Play time', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const t = (window as any).__tf;
    if (t.state.quests?.scenes) t.state.quests.scenes.length = 0;
    if (t.state.story) t.state.story.card = null;
    t.command({ type: 'openPanel', panel: 'parental' });
  });
  await page.waitForSelector('#panel details.pr-sec', { timeout: 20_000 });
  const st = () => page.evaluate(() => [...document.querySelectorAll('#panel details.pr-sec')].map((d) => `${(d as HTMLElement).dataset.sec}:${(d as HTMLDetailsElement).open ? 1 : 0}`));
  expect(await st()).toEqual(['who:1', 'time:0', 'coop:0', 'a11y:0']);
  const visible = await page.evaluate(() => [...document.querySelectorAll('#panel button, #panel input, #panel select, #panel summary')].filter((e) => (e as any).checkVisibility?.() ?? (e as HTMLElement).offsetParent !== null).length);
  expect(visible, 'few controls on first sight').toBeLessThanOrEqual(10);
  const sel = '#panel details[data-sec="time"] > summary';
  await page.evaluate((q) => document.querySelector(q)?.scrollIntoView({ block: 'center' }), sel);
  await settled(page, sel);
  await tap(cdp, await centerOf(page, sel), 90);
  await expect.poll(st).toEqual(['who:1', 'time:1', 'coop:0', 'a11y:0']);
  await page.screenshot({ path: 'docs/shots/lead-parental-folds-956x440.png' });
  await browser.close();
});
