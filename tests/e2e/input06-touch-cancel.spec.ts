import { test, expect, type Page, type CDPSession } from '@playwright/test';
import { launch, touch } from './helpers/touch';

// H1 covers simultaneous move/look followed by touchEnd. This exercises involuntary
// CDP touchCancel, stale capture, and a fresh gesture. Browser emulation, not iOS hardware.
const pose = (page: Page) => page.evaluate(() => {
  const p = (window as any).__tf.state.player;
  return { x: p.position.x as number, z: p.position.z as number, yaw: p.yaw as number };
});
type Pose = Awaited<ReturnType<typeof pose>>;
const metres = (a: Pose, b: Pose) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (a: Pose, b: Pose) => Math.abs(Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)));

async function zones(page: Page) {
  return page.evaluate(() => {
    const pick = (id: string, xs: number[], ys: number[]) => {
      for (const y of ys) for (const x of xs) {
        const pt = { x: Math.round(x * innerWidth), y: Math.round(y * innerHeight) };
        if (document.elementFromPoint(pt.x, pt.y)?.closest('#' + id)) return pt;
      }
      throw new Error('No exposed touch target: ' + id);
    };
    return {
      stick: pick('stickZone', [.18, .25, .32], [.68, .58, .78]),
      look: pick('lookPad', [.62, .68, .72], [.46, .40, .56]),
    };
  });
}

async function moveAndLook(cdp: CDPSession, page: Page, pts: Awaited<ReturnType<typeof zones>>, id: number) {
  const stick = { ...pts.stick, id };
  const look = { ...pts.look, id: id + 1 };
  await touch(cdp, 'touchStart', [stick, look]);
  // Below the sprint/autorun threshold (44 of 60 px); test ordinary held movement.
  for (let i = 1; i <= 8; i++) {
    await touch(cdp, 'touchMove', [
      { ...stick, y: stick.y - 44 * i / 8 },
      { ...look, x: look.x + 96 * i / 8 },
    ]);
    await page.waitForTimeout(50);
  }
}

for (const viewport of [{ width: 844, height: 390 }, { width: 874, height: 402 }, { width: 956, height: 440 }]) {
  test(`INPUT-06: cancel two touches stops movement and permits a fresh gesture @${viewport.width}x${viewport.height}`, async () => {
    test.setTimeout(150_000);
    const { browser, page, cdp } = await launch(viewport);
    try {
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const tf = (window as any).__tf;
        if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
        if (tf.state.story) tf.state.story.card = null;
        tf.command({ type: 'setControls', leftHand: false });
        tf.command({ type: 'openPanel', panel: null });
      });
      const pts = await zones(page);
      const before = await pose(page);
      await moveAndLook(cdp, page, pts, 17);
      await expect(page.locator('#stick')).toBeVisible();
      // Prove active input before cancellation; a disconnected/dead renderer cannot falsely pass.
      await expect.poll(async () => metres(before, await pose(page)), { timeout: 12_000 }).toBeGreaterThan(.5);
      await expect.poll(async () => angle(before, await pose(page)), { timeout: 12_000 }).toBeGreaterThan(.15);

      await touch(cdp, 'touchCancel', []);
      await expect(page.locator('#stick')).toBeHidden();
      // Give the existing movement/look easing time to settle before checking drift.
      await page.waitForTimeout(1000);
      const stopped = await pose(page);
      await page.waitForTimeout(900);
      const later = await pose(page);
      expect(metres(stopped, later), 'no held movement after cancel').toBeLessThan(.3);
      expect(angle(stopped, later), 'no held look after cancel').toBeLessThan(.05);

      // New IDs ensure an old captured pointer cannot mask a broken second gesture.
      const nextPts = await zones(page);
      await moveAndLook(cdp, page, nextPts, 41);
      await expect(page.locator('#stick')).toBeVisible();
      await expect.poll(async () => metres(later, await pose(page)), { timeout: 12_000 }).toBeGreaterThan(.5);
      await expect.poll(async () => angle(later, await pose(page)), { timeout: 12_000 }).toBeGreaterThan(.15);
      await touch(cdp, 'touchEnd', []);
      await expect(page.locator('#stick')).toBeHidden();
    } finally {
      await browser.close();
    }
  });
}
