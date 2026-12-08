/* S-3f80030 — learning a marksman rank brings a short line: "Your aim improved (marksman 1/5): tighter sling throws,
   faster bow draw" (RU too);
   S-210427c: with the sling in hand only the sling is named. Real client 956x440: the real `spendSkill` command (branch marksman) with a free point.
   Shot: docs/shots/aim-rank-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-3f80030: a new marksman rank says the aim improved', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.vitals.level = Math.max(st.vitals.level, 4); // free skill points
    if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 }); // S-210427c: the sling in hand
    (window as any).__tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
    (window as any).__tf.command({ type: 'hotbar', slot: 3 });
  });
  const stats = () => page.evaluate(() => ({ ...(window as any).__tfB1.aimRank, rank: (window as any).__tf.state.skills[(window as any).__tf.state.player.id]?.marksman ?? 0 }));
  await page.waitForTimeout(1500); // the tip reads the starting rank as its baseline
  const r0 = (await stats()).rank;
  expect((await stats()).shown).toBe(0);
  await page.evaluate(() => (window as any).__tf.command({ type: 'spendSkill', branch: 'marksman' }));
  await expect.poll(async () => (await stats()).rank, { timeout: 20_000 }).toBe(r0 + 1);
  await expect.poll(async () => (await stats()).shown, { timeout: 30_000 }).toBe(1);
  expect((await stats()).last).toMatch(new RegExp(`(marksman|меткость) ${r0 + 1}/5`));
  expect((await stats()).last).toMatch(/tighter sling throws$|праща бьёт кучнее$/); // S-210427c: only the tool in hand
  await expect.poll(() => page.locator('#b1DungeonBanner').textContent(), { timeout: 5_000 }).toMatch(/aim improved|Прицел стал точнее/);
  await page.screenshot({ path: 'docs/shots/aim-rank-956x440.png' });
  await browser.close();
});
