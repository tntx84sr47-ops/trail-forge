import { test, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { launch } from './helpers/touch';

/**
 * ITEMS E08: a sawmill job in the real game: start 3 units (3 wood → 6 planks), wait in sim time, claim at the village.
 * Chromium at 956x440 with touch; not a physical iPhone. No site panel yet (Grok G12/G13): commands go through __tf.
 */
test('E08: sawmill job 3 wood → 6 planks, claimed once', async () => {
  test.setTimeout(300_000);
  mkdirSync('docs/shots', { recursive: true });
  const { browser, page } = await launch({ width: 956, height: 440 });
  const s0 = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    document.getElementById('tutSkip')?.click();
    const v = st.villages[0];
    st.player.position.x = v.center.x;
    st.player.position.z = v.center.z;
    st.coins = Math.max(st.coins, 50);
    st.inventory.push({ id: 'wood', qty: 10 });
    const plain = (id: string) => st.inventory.filter((r: any) => r.id === id && r.uid === undefined && r.g === undefined && r.dur === undefined).reduce((a: number, r: any) => a + r.qty, 0);
    const before = { wood: plain('wood'), plank: plain('plank') };
    tf.command({ type: 'jobStart', site: `sawmill:${v.id}`, units: 3, txId: 'e2e-job' });
    return { site: `sawmill:${v.id}`, before, after: plain('wood'), jobs: st.market?.prod?.jobs?.length ?? 0, t: st.simTime };
  });
  console.log('E08 start', JSON.stringify(s0));
  expect(s0.jobs).toBe(1);
  expect(s0.after).toBe(s0.before.wood - 3);
  await page.waitForFunction((site) => (window as any).__tf.state.market?.prod?.box?.[(window as any).__tf.state.activeId]?.[site]?.plank === 6, s0.site, { timeout: 180_000 });
  const res = await page.evaluate((site) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    tf.command({ type: 'jobClaim', site, txId: 'e2e-claim' });
    tf.command({ type: 'jobClaim', site, txId: 'e2e-claim' });
    const plain = (id: string) => st.inventory.filter((r: any) => r.id === id && r.uid === undefined && r.g === undefined && r.dur === undefined).reduce((a: number, r: any) => a + r.qty, 0);
    return { plank: plain('plank'), jobs: st.market.prod.jobs.length, box: st.market.prod.box[st.activeId]?.[site] ?? null };
  }, s0.site);
  console.log('E08 claim', JSON.stringify(res));
  expect(res.plank).toBe(s0.before.plank + 6);
  expect(res.jobs).toBe(0);
  expect(res.box).toBeNull();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/shots/items-e08-sawmill-claim-956x440.png' });
  await browser.close();
});
