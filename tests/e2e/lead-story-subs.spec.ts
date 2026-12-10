/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD STORY-SUBS: Story mode «subtitles» shows an Iva card line as a bottom subtitle (no window), it moves on by itself,
 *  a tap moves on at once, and the hero can keep walking. 956x440. NOT RUN in the authoring session (no Chromium: BLOCKED). */
test('Iva card as subtitles: no window, auto-advance, tap advances', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  // slow reader first: a software-GPU run is too slow to tap a fast subtitle in time
  await page.evaluate(() => { localStorage.setItem('tf-story-mode', 'subs'); localStorage.setItem('tf-read-speed', 'slow'); localStorage.removeItem('tf-story-recap'); });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !!(window as any).__tf?.goCamp, null, { timeout: 90_000 });
  await page.evaluate(() => { document.getElementById('rotateGate') && ((document.getElementById('rotateGate') as any).hidden = true); (window as any).__tf.goCamp(); document.getElementById('tutSkip')?.click(); });
  await page.waitForTimeout(1500);
  const first = await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state.story;
    st.card = { speaker: 'narrator', lines: ['story.speaker_narrator', 'story.continue', 'story.skip'], idx: 0, choices: [], after: '', by: tf.state.activeId, at: { x: tf.state.player.position.x, z: tf.state.player.position.z }, t: tf.state.simTime };
    return true;
  });
  expect(first).toBe(true);
  await page.waitForSelector('#storySubs:not([hidden])', { timeout: 10_000 });
  expect(await page.locator('#storyCard').isHidden()).toBe(true);
  const box = await page.locator('#storySubs').boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(440);
  const idx0 = await page.evaluate(() => (window as any).__tf.state.story.card?.idx);
  // software GPU: a screenshot takes seconds and the fast reader would have moved on, so tap first and photograph after
  await page.click('#storySubs', { timeout: 15_000 });
  await page.screenshot({ path: 'docs/shots/lead-story-subs-956x440.png' });
  await page.waitForTimeout(500);
  const idx1 = await page.evaluate(() => (window as any).__tf.state.story.card?.idx ?? 99);
  expect(idx1).toBeGreaterThan(idx0);
  await page.evaluate(() => localStorage.setItem('tf-read-speed', 'fast')); // the reader speed is read every tick: now the rest leaves by itself
  await page.waitForFunction(() => !(window as any).__tf.state.story.card, null, { timeout: 40_000 });
  await browser.close();
});
