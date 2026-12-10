/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD QUEST-UX-1 Q-B: the Quest log — Now line, checklist, reward, Show on map, Done/ahead; fits 956x440 and every button is topmost. */
test('quest log: now + checklist + reward + map button, done collapsed, ahead counted', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const tf = (window as any).__tf; const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.quests.done = { ...(st.quests.done || {}), prologue: 1, ch1_bridge: 1, ch2_net: 1 };
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'journal' }));
  await page.waitForSelector('#q1-tabs');
  await page.click('#q1-tabs [data-q1tab="chapters"]');
  await page.waitForTimeout(500);
  await expect(page.locator('#q1-chapters .ql-card').first()).toBeVisible();
  await expect(page.locator('#q1-chapters .ql-now').first()).toContainText(/Now|Сейчас/);
  expect(await page.locator('#q1-chapters .ql-steps li.now').count()).toBeGreaterThanOrEqual(1);
  await expect(page.locator('#q1-chapters .ql-done summary')).toContainText(/Done|Пройдено/);
  await expect(page.locator('#q1-chapters .ql-ahead')).toBeVisible();
  await page.screenshot({ path: 'docs/shots/lead-quest-log-956x440.png' });
  const btn = page.locator('[data-ql-map]').first();
  if (await btn.count()) {
    const top = await btn.evaluate((e: any) => { e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!t && (t === e || e.contains(t)); });
    expect(top).toBe(true);
    await btn.click();
    await page.waitForTimeout(400);
    expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBe('craftmap');
  }
  await browser.close();
});

test('quest tracker pin: shows step progress; a tap opens the journal on Quests', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    st.quests.done = { ...(st.quests.done || {}), prologue: 1, ch1_bridge: 1, ch2_net: 1 };
  });
  // slow software GPU: the ch3 quest activates a few seconds in, so wait for the pin instead of a fixed pause
  await page.waitForFunction(() => { const e = document.getElementById('q1-pin'); return !!e && !e.hidden; }, null, { timeout: 60_000 });
  // finishing ch2 starts the ch3 intro as a bottom subtitle; the strip covers the pin while it plays, so skip it first
  for (let i = 0; i < 6; i++) {
    const open = await page.evaluate(() => { const e = document.getElementById('q1-scene'); return !!e && !e.hidden; });
    if (!open) break;
    await page.evaluate(() => (document.querySelector('#q1-scene .q1-skip') as HTMLElement | null)?.click());
    await page.waitForTimeout(500);
  }
  const pin = page.locator('#q1-pin');
  await expect(pin).toBeVisible();
  await expect(pin).toContainText(/\d\/\d/);
  const hit = await pin.evaluate((e: any) => { const b = e.getBoundingClientRect(); const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!t && (t === e || e.contains(t)); });
  expect(hit, 'pin topmost').toBe(true);
  await pin.click();
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBe('journal');
  await expect(page.locator('#q1-chapters .ql-card').first()).toBeVisible();
  await browser.close();
});
