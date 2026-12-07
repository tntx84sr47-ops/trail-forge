/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD: the generic "no visible button is covered" check. In each game mode every visible, touchable control (button, [data-act],
 *  [data-btn], [role=button]) must be what a finger hits at its own centre (elementFromPoint), at 956x440 touch, normal and left
 *  hand. This is the class of bug the owner reported ("Bag / Fire / buttons do nothing") and the g38 audit found twice (piece bar over
 *  kit bar, horse bar over build bars). A cover is reported by name so the owner of the cover can fix it. SwiftShader. */
const MODES: { name: string; setup: string }[] = [
  { name: 'walking', setup: `` },
  { name: 'ranged tool', setup: `st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false;` },
  { name: 'building a piece', setup: `tf.command({ type: 'buildSelect', id: 'foundation' }); await new Promise(r => setTimeout(r, 400)); document.querySelector('.panel [data-x], .pn-x')?.click();` },
  { name: 'bag open', setup: `tf.command({ type: 'openPanel', panel: 'inventory' });` },
  { name: 'craft open', setup: `tf.command({ type: 'openPanel', panel: 'craft' });` },
  { name: 'menu open', setup: `tf.command({ type: 'openPanel', panel: 'pause' });` },
  // in a village the trader / board / stable / pack chips are up: the class of bug g41 found (trader chip over a window's close button)
  { name: 'village walking', setup: `tf.goVillageCenter('lakeside');` },
  { name: 'village craft open', setup: `tf.goVillageCenter('lakeside'); await new Promise(r => setTimeout(r, 1200)); tf.command({ type: 'openPanel', panel: 'craft' });` },
  { name: 'village bag open', setup: `tf.goVillageCenter('lakeside'); await new Promise(r => setTimeout(r, 1200)); tf.command({ type: 'openPanel', panel: 'inventory' });` },
];

const SCAN = () => {
        const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof (e as HTMLElement).className === 'string' && (e as HTMLElement).className.trim() ? '.' + (e as HTMLElement).className.trim().split(/\s+/)[0] : ''}`;
        const out: string[] = [];
        let n = 0;
        document.querySelectorAll<HTMLElement>('#hud button, #hud [data-act], #hud [data-btn], #hud [role="button"]').forEach((e) => {
          const cs = getComputedStyle(e);
          if (e.hidden || cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity < 0.1 || (e as HTMLButtonElement).disabled) return;
          const b = e.getBoundingClientRect();
          if (b.width < 6 || b.height < 6) return;
          const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
          if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return; // scrolled out of a panel: not a cover problem
          // inside a scrollable panel the part that is clipped is not hit-testable: only judge controls whose centre is in the panel's box
          const sc = e.closest('.pn-scroll, .mk-sheet, .panel') as HTMLElement | null;
          if (sc) { const sb = sc.getBoundingClientRect(); if (cy < sb.top || cy > sb.bottom || cx < sb.left || cx > sb.right) return; }
          n++;
          const top = document.elementFromPoint(cx, cy);
          // a modal overlay (the menu, a dialogue) is meant to cover what lies behind it: judge only the controls inside it
          const modal = top?.closest('#menu, .menu, .dialog, .modal') as HTMLElement | null;
          if (modal && !modal.contains(e)) { const mb = modal.getBoundingClientRect(); if (mb.width * mb.height > innerWidth * innerHeight * 0.6) return; }
          // a control clipped by a scrolling ancestor (the craft tab strip) is hit-tested as that ancestor: scrolled out, not covered
          if (top && top !== e && top.contains(e)) return;
          if (!top || !(top === e || e.contains(top))) out.push(`${name(e)} "${(e.textContent ?? '').trim().slice(0, 14)}" covered by ${top ? name(top) : 'nothing'}`);
        });
        return { n, out };
};

for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) for (const layout of ['normal', 'left-hand']) {
  for (const mode of MODES) {
    test(`no covered button — ${mode.name} — ${layout} — ${vp.width}x${vp.height}`, async () => {
      test.setTimeout(150_000);
      const { browser, page } = await launch(vp);
      await page.evaluate(async ([setup, layout]) => {
        const tf = (window as any).__tf;
        const st = tf.state;
        if (layout === 'left-hand') tf.command({ type: 'setControls', leftHand: true });
        document.getElementById('tutSkip')?.click();
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        for (const id of ['wood', 'stone', 'plank']) st.inventory.push({ id, qty: 50 });
        setInterval(() => document.querySelectorAll('.q1-scene,.q1-foot').forEach((e) => e.remove()), 150);
        const AF = Object.getPrototypeOf(async function () { /* */ }).constructor;
        await new AF('tf', 'st', setup as string)(tf, st);
      }, [mode.setup, layout] as [string, string]);
      await page.waitForTimeout(1600);
      const r = await page.evaluate(SCAN);
      console.log(`${mode.name}/${layout}/${vp.width}: ${r.n} controls, covered: ${r.out.length ? r.out.join(' | ') : 'none'}`);
      expect(r.n, 'some controls are visible').toBeGreaterThan(3);
      expect(r.out, 'covered controls').toEqual([]);
      await browser.close();
    });
  }
}

test('the scan can fail: a div dropped on the Fire button is reported', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.evaluate(() => {
    const st = (window as any).__tf.state;
    document.getElementById('tutSkip')?.click();
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false;
  });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const f = document.querySelector('[data-btn="fire"]') as HTMLElement;
    const b = f.getBoundingClientRect();
    const d = document.createElement('div');
    d.id = 'probe-cover';
    d.style.cssText = `position:fixed;left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;z-index:9999`;
    document.body.appendChild(d);
  });
  const r = await page.evaluate(SCAN);
  expect(r.out.some((x: string) => x.includes('probe-cover'))).toBe(true);
  await browser.close();
});
