import { test, expect } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/**
 * ITEMS I-D11 (S-69a680b) at 956x440 (SwiftShader: layout only, no phone claim): the family sheet shows «Last gifts» under «Give coins»
 * from the change log — newest first, at most 5. One phone: a second member and the log are injected into the state.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
test('I-D11: item gift line in the gift list (956x440)', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 });
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = true;
    st.players[st.activeId] = { id: st.activeId, profile: 'adult', char: 'hero', online: true, host: true };
    st.players.kid = { id: 'kid', profile: 'child', char: 'hero', online: false, host: false };
    st.slices.kid = { coins: 12, inventory: [] };
    st.coins = 60;
    st.market.family = { coins: 10, items: {}, uniq: [] };
    st.changeLog = ([7, 6, 5, 4, 3, 2, 1].map((n) => ({ t: Math.floor(st.simTime) - n * 30, pid: n % 2 ? st.activeId : 'kid', act: 'coin_gift', target: n % 2 ? 'kid' : st.activeId, detail: String(n) })) as any[]).concat([{ t: Math.floor(st.simTime) - 5, pid: st.activeId, act: 'item_gift', target: 'kid', detail: 'wood×4+1' }]);
  });
  await page.waitForSelector('#tf-family-chip', { state: 'visible', timeout: 30_000 });
  await tap(cdp, await centerOf(page, '#tf-family-chip'), 80);
  await page.waitForSelector('#tf-family [data-gift-log]', { timeout: 15_000 });
  await expect(page.locator('#tf-family [data-gift-line]')).toHaveCount(5);
  await expect(page.locator('#tf-family [data-gift-line]').first()).toContainText('×4 +1');
  await page.locator('#tf-family [data-gift-log]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/shots/items-d11-item-gifts-956x440.png' });
  expect(errs).toEqual([]);
  await browser.close();
});
