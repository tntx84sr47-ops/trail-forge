/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD P0 S-cf11b80: with the vitals panel fully open (hp / stamina / thirst below max) the left near-action chips
 *  (Drink at the lake, waymarker, Post ...) must not overlap the vitals bars. Chromium + SwiftShader emulation. */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) test(`near-dock chips clear the vitals @${vp.width}x${vp.height}`, async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch(vp, '?jac=0');
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; const v = tf.state.vitals; v.hp = v.maxHp * 0.6; v.stamina = v.maxStamina * 0.6; v.thirst = 55; }, 100);
    tf.shotSpot('lake');
  });
  await page.waitForTimeout(3500);
  console.log('DOCKVAR ' + (await page.evaluate(() => document.documentElement.style.getPropertyValue('--tf-dock-top') + ' | dock top ' + getComputedStyle(document.querySelector('.tf-near-dock')!).top)));
  const r = await page.evaluate(() => {
    const box = (e: Element) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
    const vit = document.querySelector('#vitals'); const coins = document.querySelector('#tf-coins');
    const chips = [...document.querySelectorAll('.tf-near-dock > *, .tf-pack-chip, .tf-board-chip, .tf-sawmill-chip, .tf-exch-chip, .tf-parcel-chip, #drinkBtn, .tf-drink-chip')]
      .filter((e) => { const s = getComputedStyle(e); const b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 8 && b.height > 8; });
    return { vit: vit ? box(vit) : null, coins: coins ? box(coins) : null, chips: chips.map((c) => ({ cls: (c as HTMLElement).className.toString().slice(0, 40), id: c.id, ...box(c) })) };
  });
  console.log('DOCKVIT ' + JSON.stringify(r));
  expect(r.vit).not.toBeNull();
  for (const [name, v] of [['vitals', r.vit!], ['coins', r.coins]] as const) {
    if (!v) continue;
    for (const c of r.chips) {
      const overlap = c.l < v.r && c.r > v.l && c.t < v.b && c.b > v.t;
      expect(overlap, `${c.cls}#${c.id} overlaps the ${name}`).toBe(false);
    }
  }
  await page.screenshot({ path: `docs/shots/lead-dock-vitals-${vp.width}x${vp.height}.png` });
  await browser.close();
});
