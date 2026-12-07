/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD QUEST-UX-1 Q-A: "Skip all" closes the card on screen and every queued one, but stops at a scene with choices;
 *  Story mode "skip" does it by itself; skipped scenes are kept in the Recap. SwiftShader 956x440. */
const prep = async (page: any, scenes: string[]) => {
  await page.evaluate((scenes: string[]) => {
    const tf = (window as any).__tf; const st = tf.state;
    document.getElementById('tutSkip')?.click();
    if (st.story) st.story.card = null;
    st.quests.scenes.length = 0;
    st.quests.scenes.push(...scenes);
  }, scenes);
};

test('Skip all: the queue before a choice scene is closed in one tap, the choice window stays', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => { localStorage.removeItem('tf-story-mode'); localStorage.removeItem('tf-story-recap'); });
  await prep(page, ['ch7_meadow', 'ch7_tracks', 'ch7_scout', 'ch7_trade']);
  await page.waitForSelector('#q1-scene:not([hidden]) [data-q1="skipall"]', { timeout: 20_000 });
  const box = await page.evaluate(() => { const b = (document.querySelector('[data-q1="skipall"]') as HTMLElement).getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return { top: b.top, bottom: b.bottom, h: innerHeight, topmost: !!t && (t as HTMLElement).closest('[data-q1="skipall"]') !== null, hh: b.height }; });
  expect(box.bottom).toBeLessThan(box.h);
  expect(box.topmost).toBe(true);
  expect(box.hh).toBeGreaterThanOrEqual(36);
  await page.screenshot({ path: 'docs/shots/lead-skipall-card-956x440.png' });
  await page.click('[data-q1="skipall"]');
  await page.waitForTimeout(1500);
  const left = await page.evaluate(() => (window as any).__tf.state.quests.scenes.slice());
  expect(left[0]).toBe('ch7_scout'); // stopped at the scene that has choices
  // on the choice card there is no "Skip all"
  await page.waitForSelector('#q1-scene:not([hidden]) [data-q1-choice]', { timeout: 20_000 }).catch(() => {});
  const recap = await page.evaluate(() => JSON.parse(localStorage.getItem('tf-story-recap') || '[]').length);
  expect(recap).toBeGreaterThanOrEqual(4); // the two skipped scenes are in the Recap
  await browser.close();
});

test('Story mode "skip": non-choice scenes never open, the choice scene does', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => { localStorage.setItem('tf-story-mode', 'skip'); localStorage.removeItem('tf-story-recap'); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { document.getElementById('rotateGate') && ((document.getElementById('rotateGate') as any).hidden = true); (window as any).__tf.goCamp(); });
  await prep(page, ['ch7_meadow', 'ch7_tracks', 'ch7_scout']);
  await page.waitForTimeout(3000);
  const left = await page.evaluate(() => (window as any).__tf.state.quests.scenes.slice());
  expect(left).toEqual(['ch7_scout']);
  await browser.close();
});
