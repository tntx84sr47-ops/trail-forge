import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { launch, tap, centerOf } from './helpers/touch';

/**
 * ITEMS OD-1 (owner directive): a top-tier boss rematch reward as the bag shows it — coins, three materials and a graded
 * trophy. The reward is granted through shared/loot.ts grantBossReward on the live state (COMBAT's arena swap calls the
 * same function); before / after shots of the open bag.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

test('OD-1: boss rematch reward lands in the bag (coins + materials + trophy)', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as unknown as { __tf: TF }).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
  });
  const openBag = async () => {
    await tap(cdp as never, await centerOf(page, '[data-act="bag"]'), 80);
    await page.waitForTimeout(600);
  };
  await openBag();
  await page.screenshot({ path: 'docs/shots/items-od1-boss-before-956x440.png' });
  await openBag(); // close
  const loot = `/@fs${resolve('shared/loot.ts')}`;
  const res = await page.evaluate(async (url) => {
    const m = await import(/* @vite-ignore */ url);
    const st = (window as unknown as { __tf: TF }).__tf.state;
    let i = 0;
    while (!m.bossReward(st.seed ?? 0, 'boss_python_king', i, 4, 4).gear) i++;
    const r = m.bossReward(st.seed ?? 0, 'boss_python_king', i, 4, 4);
    const c0 = st.coins;
    const ok = m.grantBossReward(st, st.activeId, r, []);
    return { ok, r, gained: st.coins - c0 };
  }, loot);
  expect(res.ok).toBe(true);
  expect(res.gained).toBe(res.r.coins);
  expect(res.r.coins).toBeGreaterThanOrEqual(117);
  expect(res.r.items.length).toBe(3);
  await openBag();
  await page.screenshot({ path: 'docs/shots/items-od1-boss-after-956x440.png' });
  // scroll the bag grid to the bottom: ingot + the graded trophy
  await page.evaluate(() => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('*')))
      if (el.scrollHeight > el.clientHeight + 4 && getComputedStyle(el).overflowY !== 'visible' && el.offsetParent && el.textContent?.includes('Hammer')) el.scrollTop = el.scrollHeight;
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/shots/items-od1-boss-after2-956x440.png' });
  await browser.close();
});
