import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** D-1 (owner idea 18): a scene without choices is a bottom SUBTITLE — it advances by itself after its reading time, a tap also
 *  advances, no HUD button is covered, and the quest signal fires when the last line leaves. */
for (const size of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`subtitle advances by itself and by tap @${size.width}x${size.height}`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(size);
    await page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
      st.quests.scenes.length = 0;
      st.quests.scenes.unshift('cast_sign_start');
    });
    await page.waitForFunction(() => !(document.getElementById('q1-scene') as HTMLElement).hidden, null, { timeout: 90_000 });
    const card = page.locator('#q1-scene');
    await expect(card).toHaveClass(/q1-sub/);
    const first = await page.evaluate(() => document.querySelector('#q1-scene .q1-text')!.textContent);
    await page.screenshot({ path: `docs/shots/lead-subtitle-${size.width}x${size.height}.png` });
    // by itself: the line changes (or the scene closes) without a tap, within the reading time + slack
    await page.waitForFunction((f) => { const c = document.getElementById('q1-scene') as HTMLElement; return c.hidden || document.querySelector('#q1-scene .q1-text')?.textContent !== f; }, first, { timeout: 20_000 });
    // by tap: a tap on the subtitle moves on at once
    const second = await page.evaluate(() => (document.getElementById('q1-scene') as HTMLElement).hidden ? null : document.querySelector('#q1-scene .q1-text')!.textContent);
    if (second) {
      await tap(cdp, await centerOf(page, '#q1-scene .q1-text'), 60);
      await page.waitForFunction((f) => { const c = document.getElementById('q1-scene') as HTMLElement; return c.hidden || document.querySelector('#q1-scene .q1-text')?.textContent !== f; }, second, { timeout: 5_000 });
    }
    await browser.close();
  });
}

/** D-2: while a line of Jacqueline is on screen, a speech marker floats over her in the world (and never over a hidden card). */
test('a speech marker floats over the speaker while the subtitle shows', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    (document.getElementById('tutSkip') as HTMLButtonElement | null)?.click();
    st.quests.scenes.length = 0;
    st.quests.scenes.unshift('cast_sign_start'); // first line: Jacqueline
  });
  await page.waitForFunction(() => !(document.getElementById('q1-scene') as HTMLElement).hidden, null, { timeout: 90_000 });
  await page.waitForSelector('#q1-talk:not([hidden])', { timeout: 20_000 });
  const m = await page.evaluate(() => { const r = document.getElementById('q1-talk')!.getBoundingClientRect(); return { x: r.x, y: r.y, who: (document.getElementById('q1-talk') as HTMLElement).dataset.who, w: innerWidth, h: innerHeight }; });
  expect(m.who).toBe('jacqueline');
  expect(m.x).toBeGreaterThan(0);
  expect(m.y).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/lead-talk-marker-956x440.png' });
  await page.evaluate(() => { (document.querySelector('#q1-scene [data-q1="skipall"]') as HTMLElement).click(); }); // the story is skipped: no card, no marker
  await page.waitForTimeout(800);
  // the marker never outlives the subtitle: visible only while the card is on screen
  expect(await page.evaluate(() => { const t = document.getElementById('q1-talk') as HTMLElement; const c = document.getElementById('q1-scene') as HTMLElement; return t.hidden || !c.hidden; })).toBe(true);
  await browser.close();
});
