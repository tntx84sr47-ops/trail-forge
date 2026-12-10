import { test, expect, type Page, type CDPSession } from '@playwright/test';
import { launch, touch, hitCheck, settled } from './helpers/touch';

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


// Exercise actual sling charge while walking; the R1 test covers ordinary solo Fire.
// Disable aim assist through its existing E2E hook, so auto-release cannot mask
// a release/cancel ownership error. Panel transitions use actual DOM click handlers
// (synthetic clicks explicitly), while stick and Fire are trusted CDP touch input.
const charge = (page: Page) => page.evaluate(() => {
  const tf = (window as any).__tf;
  const s = (window as any).__tfB1.sling;
  return {
    aiming: tf.state.player.aiming as boolean, spinning: s.spinning as boolean,
    held: s.held as boolean, p: s.p as number, throws: s.throws as number,
    auto: s.auto as number, frames: s.frames as number,
    panel: tf.state.panel as string | null,
    qa: document.getElementById('qaOverlay')?.hidden === false,
  };
});

for (const interruption of ['fire-release', 'inventory', 'qa-rapid-close'] as const) {
  test(`INPUT-06: walk + charged Fire, ${interruption} preserves input ownership`, async () => {
    test.setTimeout(240_000);
    const { browser, page, cdp } = await launch({ width: 956, height: 440 });
    try {
      await page.evaluate(() => {
        document.getElementById('tutSkip')?.click();
        const tf = (window as any).__tf;
        const st = tf.state;
        st.familyMode = true;
        if (st.quests?.scenes) st.quests.scenes.length = 0;
        if (st.story) st.story.card = null;
        st.inventory = st.inventory.filter((r: any) => r.id !== 'stone');
        if (!st.inventory.some((r: any) => r.id === 'sling')) st.inventory.push({ id: 'sling', qty: 1 });
        tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'sling' });
        tf.command({ type: 'setControls', leftHand: false });
        tf.command({ type: 'openPanel', panel: null });
        tf.command({ type: 'look', yaw: 0.6, pitch: -0.1 });
        (window as any).__tfB1.sling.assistOff = true;
      });
      await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
      const pts = await zones(page);
      const fireSelector = '[data-btn="fire"]';
      await settled(page, fireSelector);
      const fireHit = await hitCheck(page, fireSelector);
      expect(fireHit.ok, fireHit.hit).toBe(true);
      const fire = { ...fireHit.pt, id: 18 };
      const stick = { ...pts.stick, id: 17 };
      const movedStick = { ...stick, y: stick.y - 44 };
      const before = await controlPose(page);
      const base = await charge(page);
      expect(base.aiming).toBe(false);
      await touch(cdp, 'touchStart', [stick, fire]);
      for (let i = 1; i <= 8; i++) {
        await touch(cdp, 'touchMove', [{ ...stick, y: stick.y - 44 * i / 8 }, fire]);
        await page.waitForTimeout(50);
      }
      await expect.poll(async () => metres(before, await controlPose(page)), { timeout: 15_000 }).toBeGreaterThan(.5);
      await expect.poll(async () => (await charge(page)).p, { timeout: 15_000 }).toBeGreaterThan(.3);
      const charged = await charge(page);
      expect(charged).toMatchObject({ aiming: true, spinning: true, held: true, throws: base.throws, auto: base.auto });
      expect(charged.frames).toBeGreaterThan(base.frames);
      if (interruption === 'fire-release') {
        // Release ONLY the Fire finger; stick remains physically held.
        await touch(cdp, 'touchEnd', [fire]);
        await expect.poll(async () => (await charge(page)).throws, { timeout: 10_000 }).toBe(base.throws + 1);
        await expect.poll(async () => (await charge(page)).aiming).toBe(false);
        await expect(page.locator('#stick')).toBeVisible();
        const partial = await controlPose(page);
        await touch(cdp, 'touchMove', [movedStick]);
        await expect.poll(async () => metres(partial, await controlPose(page)), { timeout: 12_000 }).toBeGreaterThan(.5);
      } else {
        const transition = await page.evaluate(mode => {
          const tf = (window as any).__tf;
          if (mode === 'inventory') {
            (document.querySelector('[data-act="bag"]') as HTMLElement).click();
            return tf.state.panel === 'inventory';
          }
          document.getElementById('qaBtn')!.click();
          const opened = document.getElementById('qaOverlay')?.hidden === false;
          (document.querySelector('[data-qa="close"]') as HTMLElement).click();
          return opened && document.getElementById('qaOverlay')?.hidden === true;
        }, interruption);
        expect(transition, 'actual panel handlers completed transition').toBe(true);
        // Both contacts are still down. Opening and closing in one JS turn
        // must invalidate charge, even when no render occurs between changes.
        await expect.poll(async () => (await charge(page)).held).toBe(false);
        await expect.poll(async () => (await charge(page)).spinning).toBe(false);
        await expect.poll(async () => (await charge(page)).aiming).toBe(false);
        await expect(page.locator('#stick')).toBeHidden();
        await page.waitForTimeout(1000);
        const stopped = await controlPose(page);
        await touch(cdp, 'touchMove', [movedStick, fire]);
        await page.waitForTimeout(900);
        expect(metres(stopped, await controlPose(page)), 'stale held input does not restart movement').toBeLessThan(.3);
        expect((await charge(page)).throws, 'interruption is not an intentional release').toBe(base.throws);
        if (interruption === 'inventory') {
          // Fixture closes the panel before physical release: test stale input
          // after close, not just CSS suppression while the panel is visible.
          await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
          await expect.poll(async () => (await charge(page)).panel).toBeNull();
        }
      }
      await touch(cdp, 'touchEnd', []);
      await page.waitForTimeout(1000);
      const after = await charge(page);
      expect(after).toMatchObject({ aiming: false, spinning: false, held: false, auto: base.auto });
      expect(after.throws).toBe(base.throws + (interruption === 'fire-release' ? 1 : 0));
      await expect(page.locator('#stick')).toBeHidden();

      // Positive recovery: a new Fire contact charges and intentionally releases.
      await settled(page, fireSelector);
      const fresh = await hitCheck(page, fireSelector);
      expect(fresh.ok, fresh.hit).toBe(true);
      await touch(cdp, 'touchStart', [{ ...fresh.pt, id: 41 }]);
      await expect.poll(async () => (await charge(page)).p, { timeout: 15_000 }).toBeGreaterThan(.3);
      await touch(cdp, 'touchEnd', []);
      await expect.poll(async () => (await charge(page)).throws, { timeout: 10_000 }).toBe(after.throws + 1);
      await expect.poll(async () => (await charge(page)).aiming).toBe(false);
    } finally {
      await touch(cdp, 'touchCancel', []).catch(() => {});
      await browser.close();
    }
  });
}
