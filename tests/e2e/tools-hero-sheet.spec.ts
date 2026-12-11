import { test } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Tool (owner verdict 2026-12-10): real-client close-up + full-body shot of each of the 3 family heroes at 956x440, new look vs `?heroart=0`.
 *  Output: docs/shots/hero-sheet/<new|old>-<father|jacqueline|adam>-<body|face>.png. Not an assertion test.
 *  The camera is placed from the character's own world position and facing (scene object `char-*`), so AI wandering and yaw conventions do not matter. */
const CHARS = [
  { id: 'father', match: /^char-(hero|player|father)/, h: 1.8, sign: 1 },
  { id: 'jacqueline', match: /^char-jac/, h: 1.3, sign: -1 },
  { id: 'adam', match: /^char-adam/, h: 0.9, sign: -1 },
] as const;
for (const [tag, q] of [['new', '?world=2'], ['old', '?world=2&heroart=0']] as const) {
  test(`hero sheet ${tag}`, async () => {
    test.setTimeout(300_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    await page.evaluate(() => {
      const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
      setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
      const st = document.createElement('style'); st.textContent = '#ui-root,#hud,.toast,[class*="banner"]{visibility:hidden!important}'; document.head.append(st);
      for (const h of tf.state.horses) { h.x = 400; h.z = 400; }
      tf.goCamp();
          });
    await page.waitForTimeout(4000);
    console.log('NAMES', JSON.stringify(await page.evaluate(() => { const n: string[] = []; (window as any).__tf.scene.traverse((o: any) => { if (/^char-/.test(o.name)) n.push(o.name); }); return n; })));
    for (const c of CHARS) {
      for (const view of ['body', 'face'] as const) {
        const ok = await page.evaluate(([src, h, view, sign]) => {
          const tf = (window as any).__tf; let obj: any = null;
          tf.scene.traverse((o: any) => { if (!obj && new RegExp(src).test(o.name) && o.name.startsWith('char-')) obj = o; });
          if (!obj) return false;
          const V = obj.position.constructor, Q = obj.quaternion.constructor;
          const THREE_Box3 = (tf.THREE?.Box3) ?? null;
          const q = obj.getWorldQuaternion(new Q());
          const f = new V(0, 0, 1).applyQuaternion(q); f.y = 0; f.normalize();
          // size from the real geometry (bounding box of the meshes), not a guess
          let minY = 1e9, maxY = -1e9, cx = 0, cz = 0, n = 0;
          obj.updateWorldMatrix(true, true);
          obj.traverse((m: any) => { if (m.isMesh && m.geometry && m.visible) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); minY = Math.min(minY, b.min.y); maxY = Math.max(maxY, b.max.y); cx += (b.min.x + b.max.x) / 2; cz += (b.min.z + b.max.z) / 2; n++; } });
          if (!n) return false;
          cx /= n; cz /= n; const H = maxY - minY;
          const d = view === 'body' ? H * 2.2 : H * 0.55;
          const ey = view === 'body' ? minY + H * 0.55 : maxY - H * 0.12;
          const ty = view === 'body' ? minY + H * 0.48 : maxY - H * 0.13;
          const sg = sign as number;
          tf.camAt([cx + f.x * d * sg, ey, cz + f.z * d * sg], [cx, ty, cz]);
          void THREE_Box3;
          return true;
        }, [c.match.source, c.h, view, c.sign] as [string, number, string, number]);
        if (!ok) { console.log('MISSING', c.id); continue; }
        await page.waitForTimeout(500);
        await page.screenshot({ path: `docs/shots/hero-sheet/${tag}-${c.id}-${view}.png` });
      }
    }
    await browser.close();
  });
}
