import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS I10: save hardening in the real client. A save code that was cut off when copying is refused with a clear reason
 * ("The save code is cut off — copy all of it") and the running game is not touched; the full code of the same game loads.
 * Chromium at 956x440 with touch; not a physical iPhone.
 */
test('I10: a cut save code is refused with a reason; the whole code loads', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.coins = 321;
    return { coins: st.coins };
  });
  expect(r.coins).toBe(321);
  const out = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    tf.command({ type: 'exportSave' });
    const code: string = st.saveCode;
    const json = atob(code);
    const cut = btoa(json.slice(0, Math.floor(json.length / 2)));
    st.coins = 50;
    tf.command({ type: 'importSave', code: cut });
    const afterCut = st.coins;
    return { afterCut, code };
  });
  expect(out.afterCut).toBe(50);
  await page.waitForTimeout(400);
  const text = await page.evaluate(() => document.body.innerText);
  expect(/The save code is cut off|Код сохранения обрезан/.test(text)).toBe(true);
  await page.screenshot({ path: 'docs/shots/items-i10-save-cut-956x440.png' });
  const coins = await page.evaluate((code: string) => {
    const tf = (window as any).__tf;
    tf.command({ type: 'importSave', code });
    return tf.state.coins;
  }, out.code);
  expect(coins).toBe(321);
  await browser.close();
});
