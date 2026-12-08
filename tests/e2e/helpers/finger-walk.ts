/* ==== LIVEOPS ==== Real finger on the left stick (#stickZone) for online e2e. Online, the client streams the stick and the
   camera yaw to the server every frame (client/src/main.ts → OnlineSim), so a scripted `tf.command({type:'move'})` /
   `look` is overwritten at once and nobody moves (that made d1-live and m5-online red). A finger is what a phone does. */
import type { CDPSession, Page } from '@playwright/test';
import { touch } from './touch';

/** Hold the stick and steer toward (x, z) (or straight ahead when `to` is null) until within `near` m or `ms` passed.
 *  Returns the last distance to the target (Infinity for straight ahead). */
export async function fingerWalk(page: Page, cdp: CDPSession, to: { x: number; z: number } | null, near: number, ms: number): Promise<number> {
  const o = await page.evaluate(() => {
    const r = document.getElementById('stickZone')!.getBoundingClientRect();
    return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.6 };
  });
  const R = 50;
  const end = Date.now() + ms;
  let d = Infinity;
  await touch(cdp, 'touchStart', [{ x: o.x, y: o.y, id: 7 }]);
  try {
    if (!to) {
      for (let i = 1; i <= 8; i++) await touch(cdp, 'touchMove', [{ x: o.x, y: o.y - (R * i) / 8, id: 7 }]);
      await page.waitForTimeout(ms);
      return d;
    }
    while (Date.now() < end) {
      const s = await page.evaluate(([tx, tz]) => {
        const st = (window as any).__tf.state; // eslint-disable-line @typescript-eslint/no-explicit-any
        return { dx: tx - st.player.position.x, dz: tz - st.player.position.z, y: st.player.yaw as number };
      }, [to.x, to.z] as const);
      d = Math.hypot(s.dx, s.dz);
      if (d <= near) break;
      const fwd = (s.dx * Math.sin(s.y) + s.dz * Math.cos(s.y)) / d; // stick up = world (sin yaw, cos yaw)
      const right = (-s.dx * Math.cos(s.y) + s.dz * Math.sin(s.y)) / d; // stick right = world (-cos yaw, sin yaw), measured
      const k = d < 3 ? 0.5 : 1;
      await touch(cdp, 'touchMove', [{ x: o.x + right * R * k, y: o.y - fwd * R * k, id: 7 }]);
      await page.waitForTimeout(150);
    }
  } finally {
    await touch(cdp, 'touchEnd', []);
  }
  return d;
}
