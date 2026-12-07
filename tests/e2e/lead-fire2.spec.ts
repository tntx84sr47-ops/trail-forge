/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, touch, centerOf, type Finger } from './helpers/touch';

/** LEAD: the left Fire button (data-btn=fire2): topmost at its centre, fires the dart rifle, sets controls.fireHeld while held, and works
 *  together with a stick finger (run and shoot). Both hands. SwiftShader emulation. */
for (const layout of ['normal', 'left-hand']) {
  test(`fire2 ${layout}: fires, holds, works while the stick finger is down`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    await page.evaluate((layout: string) => {
      const tf = (window as any).__tf;
      if (layout === 'left-hand') tf.command({ type: 'setControls', leftHand: true });
      const st = tf.state;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      document.getElementById('tutSkip')?.click();
      st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false;
      let n = 0; const seen = new Set<string>();
      setInterval(() => { for (const p of tf.state.projectiles) if (!seen.has(p.id)) { seen.add(p.id); n++; (window as any).__shots = n; } }, 10);
    }, layout);
    await page.waitForTimeout(1500);
    const c = await centerOf(page, '[data-btn="fire2"]');
    const top = await page.evaluate(([x, y]) => { const t = document.elementFromPoint(x as number, y as number) as HTMLElement | null; return t?.closest('[data-btn]')?.getAttribute('data-btn') ?? (t ? t.tagName + '#' + t.id + '.' + t.className : 'none'); }, [c.x, c.y] as any);
    expect(top).toBe('fire2');
    // it is on the opposite side to the right-hand Fire
    const f = await centerOf(page, '[data-btn="fire"]');
    expect(Math.abs(c.x - f.x)).toBeGreaterThan(300);
    // stick finger first (inside the stick zone, away from the button), then Fire 2 with the other finger
    const stickStart: Finger = layout === 'normal' ? { x: 150, y: 330, id: 1 } : { x: 800, y: 330, id: 1 };
    const stickMove: Finger = { ...stickStart, y: stickStart.y - 40 };
    const f2: Finger = { ...c, id: 2 };
    await touch(cdp, 'touchStart', [stickStart]);
    await touch(cdp, 'touchMove', [stickMove]);
    await page.waitForTimeout(200);
    const shots0 = await page.evaluate(() => (window as any).__shots ?? 0);
    await touch(cdp, 'touchStart', [stickMove, f2]);
    await page.waitForTimeout(250);
    const held = await page.evaluate(() => !!(window as any).__tf?.state && document.querySelector('[data-btn="fire2"]')!.classList.contains('on'));
    expect(held).toBe(true);
    await touch(cdp, 'touchEnd', []); // CDP lifts every finger; the Fire 2 state must clear
    await page.waitForTimeout(400);
    const shots1 = await page.evaluate(() => (window as any).__shots ?? 0);
    expect(shots1).toBeGreaterThan(shots0);
    const stillOn = await page.evaluate(() => document.querySelector('[data-btn="fire2"]')!.classList.contains('on'));
    expect(stillOn).toBe(false);
    await browser.close();
  });
}
