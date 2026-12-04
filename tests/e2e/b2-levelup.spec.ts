import { test, expect } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';
import { levelPower, requiredXp } from '../../shared/progression';

// PROGRESSION-2 (ITEMS B2): XP cost and maxima come from the curve module; level-up keeps current values (+ growth), no refill.
const L4 = levelPower(4);
const L5 = levelPower(5);
const R4 = requiredXp(4);

test('B2: level-up by a real Action tap shows the 3 s window away from buttons; bars show current/max', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.evaluate(([l4, r4]) => {
    (window as any).__tfBannerMs = 15000;
    const tf = (window as any).__tf;
    const st = tf.game.state;
    const tree = st.resources.find((r: any) => r.kind === 'tree' && r.hp > 0);
    st.player.position.x = tree.x;
    st.player.position.z = tree.z;
    st.hotbar = ['axe', null, null, null, null, null];
    st.hotbarIndex = 0;
    st.vitals.level = 4;
    st.vitals.xpToNext = r4;
    st.vitals.xp = r4 - 1;
    st.vitals.maxHp = st.vitals.hp = l4.maxHp;
    st.vitals.maxStamina = st.vitals.stamina = l4.maxStamina;
    st.labor.max = st.labor.points = l4.maxLp;
  }, [L4, R4] as const);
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
  expect([info.maxHp, info.maxSta, info.lpMax]).toEqual([L5.maxHp, L5.maxStamina, L5.maxLp]);
  expect(info.text).toContain('Level 5');
  const hpMax = Math.round(L5.maxHp);
  expect(info.hp).toMatch(new RegExp(`^\\d+/${hpMax}$`));
  expect(info.overlap, 'banner overlaps no button').toBe(0);
  await page.screenshot({ path: 'docs/shots/B2-levelup-land.png' });
  await page.waitForSelector('#levelBanner', { state: 'hidden', timeout: 30000 });
  await browser.close();
});
