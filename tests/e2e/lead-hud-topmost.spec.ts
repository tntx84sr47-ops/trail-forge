/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/** LEAD: every visible action button is the topmost element at its own centre and no two buttons overlap, in both hands, with a
 *  ranged tool (the most crowded layout: Fire, Fire 2, Aim, Action, Jump, Crouch, Team) at the three phone sizes. SwiftShader. */
const SIZES = [{ width: 956, height: 440 }, { width: 874, height: 402 }, { width: 844, height: 390 }];
for (const vp of SIZES) {
  for (const layout of ['normal', 'left-hand']) {
    test(`HUD buttons ${vp.width}x${vp.height} ${layout}: topmost and not overlapping`, async () => {
      test.setTimeout(200_000);
      const { browser, page } = await launch(vp);
      await page.evaluate((layout: string) => {
        const tf = (window as any).__tf;
        if (layout === 'left-hand') tf.command({ type: 'setControls', leftHand: true });
        const st = tf.state;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        document.getElementById('tutSkip')?.click();
        st.hotbar[0] = 'dart_rifle'; st.hotbarIndex = 0; st.familyMode = false;
      }, layout);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const out: { name: string; top: boolean; box: number[] }[] = [];
        document.querySelectorAll('[data-btn]').forEach((e: any) => {
          if (e.hidden || !e.offsetParent && getComputedStyle(e).position !== 'fixed') return;
          const b = e.getBoundingClientRect();
          if (b.width < 4) return;
          const t = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
          out.push({ name: e.dataset.btn, top: !!t && (t === e || e.contains(t)), box: [b.left, b.top, b.right, b.bottom] });
        });
        return out;
      });
      expect(r.length).toBeGreaterThanOrEqual(6);
      const notTop = r.filter((x) => !x.top).map((x) => x.name);
      expect(notTop, 'covered buttons').toEqual([]);
      const over: string[] = [];
      for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
        const a = r[i].box, b = r[j].box;
        if (a[0] < b[2] - 2 && b[0] < a[2] - 2 && a[1] < b[3] - 2 && b[1] < a[3] - 2) over.push(`${r[i].name}/${r[j].name}`);
      }
      expect(over, 'overlapping buttons').toEqual([]);
      const off = r.filter((x) => x.box[0] < 0 || x.box[1] < 0 || x.box[2] > vp.width || x.box[3] > vp.height).map((x) => x.name);
      expect(off, 'off-screen buttons').toEqual([]);
      await browser.close();
    });
  }
}
