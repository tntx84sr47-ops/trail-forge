import { test, expect } from '@playwright/test';
import { launch, touch, centerOf } from './helpers/touch';
import { levelPower, requiredXp } from '../../shared/progression';

/** ITEMS B2 (PROGRESSION-2) at 956x440, real touch: level 150 → 151 by chopping; banner shows the actual small deltas (+0.46 HP). */
const VP = { width: 956, height: 440 };
const L150 = levelPower(150);
const R150 = requiredXp(150);

test('ITEMS-B2: no level ceiling — level 150 chops to 151, banner shows actual diminishing deltas, bars rounded', async () => {
  test.setTimeout(120_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(([p, r]) => {
    (window as any).__tfBannerMs = 15000; // eslint-disable-line @typescript-eslint/no-explicit-any
    document.getElementById('tutSkip')?.click();
    const st = (window as any).__tf.state; // eslint-disable-line @typescript-eslint/no-explicit-any
    const tree = st.resources.find((x: { kind: string; hp: number }) => x.kind === 'tree' && x.hp > 0);
    const g = (window as any).__tf.game ?? (window as any).__TF.game; // eslint-disable-line @typescript-eslint/no-explicit-any
    st.player.position.x = tree.x + 4.5;
    st.player.position.z = tree.z;
    st.player.position.y = g.heightAt(tree.x + 4.5, tree.z) + 0.1;
    st.player.yaw = Math.atan2(tree.x - st.player.position.x, tree.z - st.player.position.z);
    for (const x of st.resources) if (x !== tree) x.x += 600;
    st.hotbar = ['axe', null, null, null, null, null];
    st.hotbarIndex = 0;
    st.vitals.level = 150;
    st.skills[st.player.id] = { builder: 5, tracker: 5, trader: 5, farmer: 5 }; // every node learned
    st.vitals.xpToNext = r;
    st.vitals.xp = r - 1;
    st.vitals.maxHp = st.vitals.hp = p.maxHp;
    st.vitals.maxStamina = st.vitals.stamina = p.maxStamina;
    st.labor.max = st.labor.points = p.maxLp;
  }, [L150, R150] as const);
  await page.waitForTimeout(400);
  const at = await centerOf(page, '[data-btn="action"]');
  await touch(cdp, 'touchStart', [{ ...at, id: 1 }]);
  await page.waitForSelector('#levelBanner:not([hidden])', { timeout: 30_000 });
  await touch(cdp, 'touchEnd', []);
  const info = await page.evaluate(() => {
    const st = (window as any).__tf.state; // eslint-disable-line @typescript-eslint/no-explicit-any
    return { level: st.vitals.level, xpToNext: st.vitals.xpToNext, text: document.querySelector('#levelBanner')!.textContent ?? '', hp: document.querySelector('#hpText')!.textContent };
  });
  expect(info.level).toBe(151);
  expect(info.xpToNext).toBe(requiredXp(151));
  expect(info.text).toContain('151');
  expect(info.text).toContain('+0.46');
  expect(info.text, 'no unspendable skill point once every node is learned').not.toContain('⭐');
  expect(info.hp).toMatch(/^\d+\/569$/);
  await page.screenshot({ path: 'docs/shots/items-b2-level151-956x440.png' });
  await browser.close();
});
