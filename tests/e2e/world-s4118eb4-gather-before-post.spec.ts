import { test, expect } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

/** WORLD S-4118eb4: axe in hand, a tree nearer than the signpost — a real tap on Action chops the tree, the Travel window stays shut. */
test('S-4118eb4: Action at a tree beside the camp signpost chops it, Travel opens only with no node nearer @956x440', async () => {
  test.setTimeout(120_000);
  const { page, cdp } = await launch({ width: 956, height: 440 });
  const place = (treeOff: number) =>
    page.evaluate((off) => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      st.familyMode = false;
      const post = tf.signposts().find((s: { id: string }) => s.id === 'camp') ?? tf.signposts()[0];
      const p = st.player.position;
      p.x = post.x + 2; p.z = post.z; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
      st.player.work = null;
      const tree = st.resources.find((r: { kind: string; hp: number }) => r.kind === 'tree' && r.hp > 0);
      for (const r of st.resources) if (r !== tree && Math.hypot(r.x - p.x, r.z - p.z) < 8) r.x += 600;
      tree.x = p.x + off; tree.z = p.z; tree.y = tf.game.heightAt(tree.x, tree.z);
      st.player.yaw = Math.atan2(tree.x - p.x, tree.z - p.z);
      const axe = st.hotbar.indexOf('axe');
      tf.command({ type: 'hotbar', slot: axe });
      tf.command({ type: 'openPanel', panel: null });
      return { post: post.id, axe };
    }, treeOff);
  const placed = await place(0.8);
  expect(placed.axe).toBeGreaterThanOrEqual(0);
  await page.waitForTimeout(500);
  const a = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ id: 3, x: a.x, y: a.y }]);
  await page.waitForTimeout(500);
  const mid = await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const p = st.player.position;
    const post = tf.signposts().find((s: { id: string }) => s.id === 'camp') ?? tf.signposts()[0];
    const tree = st.resources.filter((r: { kind: string; hp: number }) => r.kind === 'tree' && r.hp > 0).map((r: { x: number; z: number }) => Math.hypot(r.x - p.x, r.z - p.z)).sort((x: number, y: number) => x - y)[0];
    return { panel: st.panel, work: st.player.work?.kind ?? null, dPost: Math.hypot(post.x - p.x, post.z - p.z), dTree: tree };
  });
  console.log('S-4118eb4 mid', JSON.stringify(mid));
  await page.screenshot({ path: 'docs/shots/world-s4118eb4-chop-by-post-956x440.png' });
  await touch(cdp, 'touchEnd', []);
  expect(mid.panel, 'chopping beside the signpost must not open Travel').not.toBe('travel');
  expect(mid.work).toBe('tree');

  // the tree out of reach (7 m): the same tap opens the signpost as before
  await place(7);
  await page.waitForTimeout(400);
  await touch(cdp, 'touchStart', [{ id: 4, x: a.x, y: a.y }]);
  await page.waitForTimeout(400);
  await touch(cdp, 'touchEnd', []);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBe('travel');
  await page.screenshot({ path: 'docs/shots/world-s4118eb4-post-opens-956x440.png' });
});
