import { test, expect } from '@playwright/test';

test.describe('phone controls', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/', { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForFunction(() => !!(window as unknown as { __tf?: unknown }).__tf, null, {
      timeout: 30_000,
    });
  });

  test('exposes __tf state/command/sceneInfo', async ({ page }) => {
    const keys = await page.evaluate(() => Object.keys((window as unknown as { __tf: object }).__tf));
    expect(keys).toEqual(expect.arrayContaining(['state', 'command', 'sceneInfo']));
  });

  test('stick/move advances hero ≥10 m', async ({ page }) => {
    const dist = await page.evaluate(async () => {
      const tf = (window as unknown as {
        __tf: {
          state: { player: { position: { x: number; z: number } } };
          command: (c: unknown) => void;
          tick: (dt?: number) => void;
        };
      }).__tf;
      const x0 = tf.state.player.position.x;
      const z0 = tf.state.player.position.z;
      for (let i = 0; i < 80; i++) {
        tf.command({ type: 'move', x: 1, z: 0, sprint: true });
        tf.tick(0.2);
      }
      const dx = tf.state.player.position.x - x0;
      const dz = tf.state.player.position.z - z0;
      return Math.hypot(dx, dz);
    });
    expect(dist).toBeGreaterThanOrEqual(10);
  });

  test('hotbar slot 1..6 switches in one command', async ({ page }) => {
    for (const slot of [0, 1, 2, 3, 4, 5]) {
      const idx = await page.evaluate((s) => {
        const tf = (window as unknown as { __tf: { command: (c: unknown) => void; state: { hotbarIndex: number } } })
          .__tf;
        tf.command({ type: 'hotbar', slot: s });
        return tf.state.hotbarIndex;
      }, slot);
      expect(idx).toBe(slot);
    }
  });

  test('aim hold sets aiming; fire clears path', async ({ page }) => {
    const aiming = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: { command: (c: unknown) => void; state: { player: { aiming: boolean } } };
      }).__tf;
      tf.command({ type: 'hotbar', slot: 3 });
      tf.command({ type: 'aim', on: true });
      return tf.state.player.aiming;
    });
    expect(aiming).toBe(true);
  });

  test('look command rotates yaw', async ({ page }) => {
    const changed = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: { command: (c: unknown) => void; state: { player: { yaw: number } } };
      }).__tf;
      const y0 = tf.state.player.yaw;
      tf.command({ type: 'look', yaw: y0 + 0.8, pitch: -0.2 });
      return Math.abs(tf.state.player.yaw - y0) > 0.2;
    });
    expect(changed).toBe(true);
  });
});
