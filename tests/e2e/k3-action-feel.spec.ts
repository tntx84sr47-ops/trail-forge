import { test, expect } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

test('K3: real Action taps give chips, material sound, flying icon, +N text, tree-fall shake, button squish', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.command({ type: 'openPanel', panel: null });
    const st = tf.game.state;
    const tree = st.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    st.player.position.x = tree.x + 1.2;
    st.player.position.z = tree.z;
    st.player.yaw = Math.atan2(tree.x - st.player.position.x, tree.z - st.player.position.z);
    st.hotbar = ['axe', 'pick', 'sickle', null, null, null];
    st.hotbarIndex = 0;
    (window as any).__tfTreeHp = () => st.resources.find((r: any) => r.id === tree.id).hp;
  });
  await page.waitForTimeout(500);
  const btn = await centerOf(page, '[data-btn="action"]');

  // Chopping is hold-to-work: one finger stays on Action until the tree is down.
  let shot = false;
  await touch(cdp, 'touchStart', [{ ...btn, id: 1 }]);
  const until = Date.now() + 90_000;
  while (Date.now() < until && !(await page.evaluate(() => (window as any).__tfTreeHp() <= 0))) {
    if (!shot) {
      const txt = await page.evaluate(() => [...document.querySelectorAll('.fx-float')].map((e) => e.textContent));
      if (txt.some((t) => /^\+\d/.test(t ?? ''))) {
        shot = true;
        await page.screenshot({ path: 'docs/shots/K3-chop-fx-land.png' });
      }
    }
    await page.waitForTimeout(120);
  }
  await touch(cdp, 'touchEnd', []);
  expect(shot, 'a "+N" float showed up while chopping').toBe(true);
  await page.waitForTimeout(800);
  const fx = await page.evaluate(() => (window as any).__tf.fxStats());
  expect(fx.particles, 'chips spawned').toBeGreaterThan(20);
  expect(fx.floaters, '+N text').toBeGreaterThanOrEqual(3);
  expect(fx.flies, 'icon flew to the bag').toBeGreaterThanOrEqual(3);
  expect(fx.shakes, 'tree fall shake').toBeGreaterThanOrEqual(1);
  expect(fx.sounds).toContain('hit-wood');
  expect(fx.sounds).toContain('tree-fall');

  // button squish while a real finger is down
  await touch(cdp, 'touchStart', [{ ...btn, id: 1 }]);
  await page.waitForTimeout(1200);
  const scale = await page.evaluate(() => getComputedStyle(document.querySelector('[data-btn="action"]') as HTMLElement).scale);
  await touch(cdp, 'touchEnd', []);
  expect(scale, 'pressed button is squished').not.toBe('none');
  expect(parseFloat(scale)).toBeLessThan(0.97);

  // stone → stone sound, fiber → grass sound
  for (const [kind, slot, sound] of [['stone', 1, 'hit-stone'], ['fiber', 2, 'hit-grass']] as const) {
    await page.evaluate(([k, s]) => {
      const tf = (window as any).__tf;
      const st = tf.game.state;
      const n = st.resources.find((r: any) => r.kind === k && r.hp > 0);
      st.player.position.x = n.x + 1;
      st.player.position.z = n.z;
      tf.command({ type: 'hotbar', slot: s });
    }, [kind, slot] as const);
    await page.waitForTimeout(400);
    await touch(cdp, 'touchStart', [{ ...btn, id: 1 }]);
    const stop = Date.now() + 30_000;
    while (Date.now() < stop && !(await page.evaluate(() => (window as any).__tf.fxStats().sounds)).includes(sound)) await page.waitForTimeout(150);
    await touch(cdp, 'touchEnd', []);
    expect((await page.evaluate(() => (window as any).__tf.fxStats())).sounds).toContain(sound);
  }
  await browser.close();
});
