import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS I11 (WORLD inbox): the carry-weight bar relabels on a live RU↔EN switch (it used to keep "HEAVY" in RU until the
 * weight changed). Heavy bag → label in EN → tap the language button → RU label without any weight change → back to EN.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; command: (c: unknown) => boolean }; // eslint-disable-line @typescript-eslint/no-explicit-any
const label = (page: Page) => page.evaluate(() => document.querySelector('#wtBar b')?.textContent ?? '');

test('I11: weight bar label follows the language switch', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.inventory.push({ id: 'stone', qty: 400 });
  });
  await page.waitForFunction(() => /heavy|тяжело|over|перегруз/i.test(document.querySelector('#wtBar b')?.textContent ?? ''), null, { timeout: 10_000 });
  const first = await label(page);
  const isRu = /[а-я]/i.test(first);
  const tapLang = async () => {
    await tap(cdp as never, await centerOf(page, '[data-act="lang"]'), 80);
    await page.waitForTimeout(400);
  };
  await tapLang();
  const second = await label(page);
  expect(second).not.toBe(first);
  expect(/[а-я]/i.test(second)).toBe(!isRu);
  if (!isRu) await page.screenshot({ path: 'docs/shots/items-i11-weight-ru-956x440.png' });
  await tapLang();
  expect(await label(page)).toBe(first);
  if (isRu) await page.screenshot({ path: 'docs/shots/items-i11-weight-ru-956x440.png' });
  else await page.screenshot({ path: 'docs/shots/items-i11-weight-en-956x440.png' });
  await browser.close();
});
