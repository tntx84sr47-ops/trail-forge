import { test, expect } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';

test('B2: level-up by a real Action tap shows the 3 s window away from buttons; bars show current/max', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(() => {
    (window as any).__tfBannerMs = 15000;
    const tf = (window as any).__tf;
    const st = tf.game.state;
    const tree = st.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    st.player.position.x = tree.x;
    st.player.position.z = tree.z;
    st.hotbar = ['axe', null, null, null, null, null];
    st.hotbarIndex = 0;
    st.vitals.xp = st.vitals.xpToNext - 1;
    st.vitals.level = 4;
    st.vitals.xpToNext = st.vitals.xp + 1;
  });
  await page.waitForTimeout(400);
  // Chopping is a hold-to-work action (K3): keep the finger on Action until the level-up banner shows.
  const at = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await page.waitForSelector('#levelBanner:not([hidden])', { timeout: 30_000 });
  await touch(cdp, 'touchEnd', []);
  const info = await page.evaluate(() => {
    const st = (window as any).__tf.game.state;
    const b = document.querySelector('#levelBanner')!.getBoundingClientRect();
    const btns = [...document.querySelectorAll('#hud button, #hud .orb')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0 && getComputedStyle(document.body).visibility !== 'x');
    const overlap = btns.filter((r) => !(r.right < b.left || r.left > b.right || r.bottom < b.top || r.top > b.bottom)).length;
    return {
      level: st.vitals.level, maxHp: st.vitals.maxHp, maxSta: st.vitals.maxStamina, lpMax: st.labor.max,
      text: document.querySelector('#levelBanner')!.textContent, lab: document.querySelector('#labText')!.textContent,
      hp: document.querySelector('#hpText')!.textContent, overlap,
    };
  });
  expect(info.level).toBe(5);
  expect([info.maxHp, info.maxSta, info.lpMax]).toEqual([140, 140, 140]);
  expect(info.text).toContain('Level 5');
  expect(info.lab).toBe('140/140');
  expect(info.hp).toBe('140/140');
  expect(info.overlap, 'banner overlaps no button').toBe(0);
  await page.screenshot({ path: 'docs/shots/B2-levelup-land.png' });
  await page.waitForSelector('#levelBanner', { state: 'hidden', timeout: 30000 });
  await browser.close();
});
