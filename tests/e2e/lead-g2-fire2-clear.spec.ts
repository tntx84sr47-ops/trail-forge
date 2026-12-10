/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD G2 (Grok queue): the left Fire button `fire2` (ranged tool equipped) must not overlap ANY other visible HUD element —
 *  drawn or touchable element inside #hud (tutorial arrow forced on, Jacqueline present by default) in both hands at the
 *  three phone sizes. Reports the overlapping element by id/class. The chat bar only exists inside a room, so it is NOT
 *  covered here (needs the room server: follow-up). A probe test proves the scan can fail. SwiftShader. */
const SCAN = () => {
        const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof (e as HTMLElement).className === 'string' && (e as HTMLElement).className.trim() ? '.' + (e as HTMLElement).className.trim().split(/\s+/).slice(0, 2).join('.') : ''}`;
        const f = document.querySelector('[data-btn="fire2"]') as HTMLElement | null;
        if (!f || f.hidden) return { shown: false, over: [] as string[], box: [0, 0, 0, 0] };
        const fb = f.getBoundingClientRect();
        const over: string[] = [];
        document.querySelectorAll('#hud *').forEach((e) => {
          if (e === f || f.contains(e) || e.contains(f)) return;
          if ((e as HTMLElement).closest('#presenceLayer')) return; // world-anchored name plates (pointer-events none) follow people across the screen: not HUD
          const h = e as HTMLElement;
          const cs = getComputedStyle(h);
          if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.05 || h.hidden) return;
          // only things that draw something or take a touch: skip layout wrappers and the full-screen zones
          const drawn = h.matches('button,input,[data-act],[data-btn],.chip,.tut-arrow,svg,canvas,img') || (h.childElementCount === 0 && (h.textContent ?? '').trim() !== '');
          if (!drawn) return;
          const b = h.getBoundingClientRect();
          if (b.width < 4 || b.height < 4 || b.width > innerWidth * 0.8) return;
          if (fb.left < b.right - 2 && b.left < fb.right - 2 && fb.top < b.bottom - 2 && b.top < fb.bottom - 2) over.push(name(h));
        });
        return { shown: true, over, box: [fb.left, fb.top, fb.right, fb.bottom] };
};
const SIZES = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
for (const vp of SIZES) {
  for (const layout of ['normal', 'left-hand']) {
    test(`fire2 clear of the HUD ${vp.width}x${vp.height} ${layout}`, async () => {
      test.setTimeout(200_000);
      const { browser, page } = await launch(vp);
      await page.evaluate((layout: string) => {
        const tf = (window as any).__tf;
        if (layout === 'left-hand') tf.command({ type: 'setControls', leftHand: true });
        const st = tf.state;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false;
        document.getElementById('tutArrow')?.classList.add('on'); // worst case: the tutorial arrow is up
      }, layout);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(SCAN);
      expect(r.shown, 'fire2 is visible with a ranged tool').toBe(true);
      expect(r.over, 'HUD elements overlapping fire2').toEqual([]);
      expect(r.box[0] >= 0 && r.box[2] <= vp.width && r.box[1] >= 0 && r.box[3] <= vp.height, 'fire2 on screen').toBe(true);
      await browser.close();
    });
  }
}

test('fire2 check can fail: a chip dropped on the button is reported', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false;
  });
  await page.waitForTimeout(1500); // a tick shows the Fire buttons for the ranged tool
  await page.evaluate(() => {
    const f = document.querySelector('[data-btn="fire2"]') as HTMLElement;
    const b = f.getBoundingClientRect();
    const c = document.createElement('button');
    c.className = 'chip probe'; c.textContent = 'probe';
    c.style.cssText = `position:fixed;left:${b.left}px;top:${b.top}px;width:40px;height:30px;z-index:50`;
    document.getElementById('hud')!.appendChild(c);
  });
  await page.waitForTimeout(800);
  const r = await page.evaluate(SCAN);
  expect(r.over.some((n: string) => n.includes('probe'))).toBe(true);
  await browser.close();
});
