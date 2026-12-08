import { test, expect, type Page } from '@playwright/test';
import { centerOf, launch, tap } from './helpers/touch';

/* LEAD S-7480564: the grown-up taps 🐴 in the family sheet, the family puts coins in, the bar and the chip fill up.
   Real CDP taps, 956x440 and 844x390, EN + RU. Emulation only, not a real iPhone. */
/* eslint-disable @typescript-eslint/no-explicit-any */
async function setup(page: Page, ru: boolean) {
  await page.evaluate((ru) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.familyMode = true;
    st.parental.profile = 'adult';
    if (st.players[st.activeId]) st.players[st.activeId].profile = 'adult';
    st.coins = 200;
    st.market.family = { coins: 0, items: {}, uniq: [] };
    delete st.market.goal;
    if (ru) (document.querySelector('[data-lang="ru"], #langRu') as HTMLElement | null)?.click();
  }, ru);
  await page.waitForTimeout(500);
}
const tapSel = async (page: Page, cdp: any, sel: string) => {
  await page.waitForSelector(sel, { state: 'visible', timeout: 20_000 });
  await page.evaluate((q) => (document.querySelector(q) as HTMLElement | null)?.scrollIntoView({ block: 'center' }), sel);
  await page.waitForTimeout(150);
  await tap(cdp, await centerOf(page, sel), 70);
  await page.waitForTimeout(250);
};

for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`LEAD family goal: pick a horse, put coins, the bar and the chip fill @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch(vp);
    await setup(page, false);
    await tapSel(page, cdp, '#tf-family-chip');
    await tapSel(page, cdp, '#tf-goal [data-op="set"][data-kind="horse"]');
    await page.waitForFunction(() => (window as any).__tf.state.market.goal?.kind === 'horse', null, { timeout: 10_000 });
    for (let i = 0; i < 3; i++) await tapSel(page, cdp, '[data-fm="put"][data-what="coins"]');
    await page.waitForFunction(() => (window as any).__tf.state.market.family.coins === 15, null, { timeout: 10_000 });
    const share = Number(await page.getAttribute('#tf-goal', 'data-share'));
    expect(share).toBeCloseTo(15 / 150, 2);
    await tapSel(page, cdp, '#tf-goal [data-op="adjust"][data-delta="-10"]');
    await page.waitForFunction(() => (window as any).__tf.state.market.goal?.target === 140, null, { timeout: 10_000 });
    // the goal bar is fully inside the sheet and does not cover the close button
    const r = await page.evaluate(() => {
      const b = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      const g = b('#tf-goal'), sh = b('#tf-family'), x = b('.tf-family-x');
      return { inside: g.left >= sh.left - 1 && g.right <= sh.right + 1, overX: !(g.bottom <= x.top || g.top >= x.bottom || g.right <= x.left || g.left >= x.right) };
    });
    expect(r.inside).toBe(true);
    expect(r.overX).toBe(false);
    await page.screenshot({ path: `docs/shots/lead-family-goal-${vp.width}x${vp.height}.png` });
    await tapSel(page, cdp, '.tf-family-x');
    const chip = (await page.textContent('#tf-family-chip')) ?? '';
    expect(chip).toContain('🐴 15/140');
    const cb = await page.evaluate(() => { const c = document.getElementById('tf-family-chip')!.getBoundingClientRect(); return { r: c.right, w: innerWidth }; });
    expect(cb.r).toBeLessThanOrEqual(cb.w);
    await page.screenshot({ path: `docs/shots/lead-family-goal-chip-${vp.width}x${vp.height}.png` });
    await browser.close();
  });
}

for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`LEAD family chip never sits on the vitals bars or the coins row @${vp.width}x${vp.height}`, async () => {
    test.setTimeout(180_000);
    const { browser, page } = await launch(vp);
    await setup(page, false);
    await page.evaluate(() => { const st = (window as any).__tf.state; st.vitals.hp = Math.max(1, st.vitals.hp * 0.5); st.market.goal = { kind: 'horse', target: 150, by: st.activeId, t: 0 }; });
    await page.waitForTimeout(900);
    const r = await page.evaluate(() => {
      const b = (s: string) => document.querySelector(s)?.getBoundingClientRect();
      const hit = (a?: DOMRect, c?: DOMRect) => !!a && !!c && a.height > 0 && c.height > 0 && !(a.bottom <= c.top || a.top >= c.bottom || a.right <= c.left || a.left >= c.right);
      const chip = b('#tf-family-chip');
      return { vit: hit(chip, b('#vitals')), coins: hit(chip, b('#tf-coins')), inView: !!chip && chip.right <= innerWidth && chip.top >= 0 };
    });
    expect(r).toEqual({ vit: false, coins: false, inView: true });
    await page.screenshot({ path: `docs/shots/lead-family-chip-place-${vp.width}x${vp.height}.png` });
    await browser.close();
  });
}
