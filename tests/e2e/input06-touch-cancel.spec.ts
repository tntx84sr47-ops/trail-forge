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


// Partial release differs from touchCancel: one control must keep ownership.
// Use the camera basis (not the avatar's facing) as the actual look observable.
const controlPose = (page: Page) => page.evaluate(() => {
  const tf = (window as any).__tf;
  const p = tf.state.player.position;
  const f = tf.cameraBasis().forward;
  return { x: p.x as number, z: p.z as number, yaw: Math.atan2(f[0], f[2]) };
});

for (const viewport of [{ width: 844, height: 390 }, { width: 956, height: 440 }]) {
  for (const released of ['stick', 'look'] as const) {
    test(`INPUT-06: release ${released} without stopping the other control @${viewport.width}x${viewport.height}`, async () => {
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
          const trace: Array<{ type: string; id: number; zone: string; trusted: boolean }> = [];
          (window as any).__input06CrossTrace = trace;
          for (const type of ['pointerdown', 'pointerup', 'pointercancel'] as const) {
            document.addEventListener(type, e => {
              if (e.pointerType !== 'touch') return;
              const zone = (e.target as HTMLElement | null)?.closest('#stickZone, #lookPad')?.id ?? '';
              trace.push({ type, id: e.pointerId, zone, trusted: e.isTrusted });
            }, true);
          }
        });
        const pts = await zones(page);
        const before = await controlPose(page);
        await moveAndLook(cdp, page, pts, 17);
        await expect(page.locator('#stick')).toBeVisible();
        await expect.poll(async () => metres(before, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.5);
        await expect.poll(async () => angle(before, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.15);

        const stick = { ...pts.stick, y: pts.stick.y - 44, id: 17 };
        const look = { ...pts.look, x: pts.look.x + 96, id: 18 };
        // Nonempty touchEnd specifies the released contact in the recorded Chromium
        // sequence. Validate the real pointer IDs; do not assume the CDP IDs match.
        await touch(cdp, 'touchEnd', [released === 'stick' ? stick : look]);
        const trace = await page.evaluate(() => (window as any).__input06CrossTrace as Array<{ type: string; id: number; zone: string; trusted: boolean }>);
        const downs = trace.filter(e => e.type === 'pointerdown');
        const ups = trace.filter(e => e.type === 'pointerup');
        expect(downs).toHaveLength(2);
        expect(downs.every(e => e.trusted)).toBe(true);
        expect(downs.map(e => e.zone).sort()).toEqual(['lookPad', 'stickZone']);
        expect(downs[0].id).not.toBe(downs[1].id);
        expect(ups).toHaveLength(1);
        expect(ups[0].trusted).toBe(true);
        expect(ups[0].id).toBe(downs.find(e => e.zone === (released === 'stick' ? 'stickZone' : 'lookPad'))!.id);
        expect(trace.filter(e => e.type === 'pointercancel')).toHaveLength(0);

        // Let movement and look easing settle before measuring independence.
        await page.waitForTimeout(1000);
        const partial = await controlPose(page);
        if (released === 'stick') {
          await expect(page.locator('#stick')).toBeHidden();
          for (let i = 1; i <= 8; i++) {
            await touch(cdp, 'touchMove', [{ ...look, x: look.x - 80 * i / 8 }]);
            await page.waitForTimeout(50);
          }
          await expect.poll(async () => angle(partial, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.15);
          expect(metres(partial, await controlPose(page)), 'released stick stays neutral while look moves').toBeLessThan(.3);
        } else {
          await expect(page.locator('#stick')).toBeVisible();
          await expect.poll(async () => metres(partial, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.5);
          expect(angle(partial, await controlPose(page)), 'released look does not keep turning').toBeLessThan(.05);
        }
        await touch(cdp, 'touchEnd', []);
        await expect(page.locator('#stick')).toBeHidden();
        await page.waitForTimeout(1000);
        const stopped = await controlPose(page);
        await page.waitForTimeout(800);
        expect(metres(stopped, await controlPose(page))).toBeLessThan(.3);
        expect(angle(stopped, await controlPose(page))).toBeLessThan(.05);
        // Recovery: the same two controls accept fresh contacts after partial release.
        await moveAndLook(cdp, page, await zones(page), 41);
        await expect.poll(async () => metres(stopped, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.5);
        await expect.poll(async () => angle(stopped, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.15);
      } finally {
        await touch(cdp, 'touchCancel', []).catch(() => {});
        await browser.close();
      }
    });
  }
}
