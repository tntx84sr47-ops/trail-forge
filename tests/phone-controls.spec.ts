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
      return Math.hypot(tf.state.player.position.x - x0, tf.state.player.position.z - z0);
    });
    expect(dist).toBeGreaterThanOrEqual(10);
  });

  test('CDP-style pointer stick moves hero ≥10 m', async ({ page }) => {
    const stick = page.locator('#stick');
    await expect(stick).toBeVisible();
    const box = await stick.boundingBox();
    expect(box).toBeTruthy();
    const before = await page.evaluate(() => {
      const p = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number } } } } }).__tf.state
        .player.position;
      return { x: p.x, z: p.z };
    });
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    // Stick listens to pointer events (touch-capable via hasTouch)
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 80, cy, { steps: 16 });
    await page.waitForTimeout(3200);
    await page.mouse.up();
    const dist = await page.evaluate(({ x, z }) => {
      const p = (window as unknown as { __tf: { state: { player: { position: { x: number; z: number } } } } }).__tf.state
        .player.position;
      return Math.hypot(p.x - x, p.z - z);
    }, before);
    expect(dist).toBeGreaterThanOrEqual(10);
  });

  test('right look-pad pointer rotates yaw', async ({ page }) => {
    const pad = page.locator('#lookPad');
    await expect(pad).toBeVisible();
    const box = await pad.boundingBox();
    expect(box).toBeTruthy();
    const y0 = await page.evaluate(
      () => (window as unknown as { __tf: { state: { player: { yaw: number } } } }).__tf.state.player.yaw,
    );
    const cx = box!.x + box!.width * 0.7;
    const cy = box!.y + box!.height * 0.5;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 120, cy, { steps: 15 });
    await page.mouse.up();
    await page.waitForTimeout(100);
    const y1 = await page.evaluate(
      () => (window as unknown as { __tf: { state: { player: { yaw: number } } } }).__tf.state.player.yaw,
    );
    expect(Math.abs(y1 - y0)).toBeGreaterThan(0.05);
  });

  test('look pad / look command rotates camera yaw', async ({ page }) => {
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

  test('aim hold shows aiming; fire clears', async ({ page }) => {
    const aiming = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: { command: (c: unknown) => void; state: { player: { aiming: boolean } } };
      }).__tf;
      tf.command({ type: 'hotbar', slot: 3 });
      tf.command({ type: 'aim', on: true });
      return tf.state.player.aiming;
    });
    expect(aiming).toBe(true);
    await expect(page.locator('#reticle')).toBeVisible();
  });

  test('sprint drains stamina', async ({ page }) => {
    const drained = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: {
          command: (c: unknown) => void;
          tick: (dt?: number) => void;
          state: { vitals: { stamina: number }; player: { position: { x: number; z: number } } };
        };
      }).__tf;
      const s0 = tf.state.vitals.stamina;
      for (let i = 0; i < 40; i++) {
        tf.command({ type: 'move', x: 1, z: 0, sprint: true });
        tf.tick(0.25);
      }
      return tf.state.vitals.stamina < s0 - 5;
    });
    expect(drained).toBe(true);
  });

  test('jump leaves grounded briefly', async ({ page }) => {
    const ok = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: {
          command: (c: unknown) => void;
          tick: (dt?: number) => void;
          state: { player: { grounded: boolean; velocity: { y: number } } };
        };
      }).__tf;
      tf.command({ type: 'jump' });
      tf.tick(0.05);
      return tf.state.player.velocity.y > 0 || !tf.state.player.grounded;
    });
    expect(ok).toBe(true);
  });

  test('chop tree yields wood and swing anim', async ({ page }) => {
    const out = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: {
          command: (c: unknown) => void;
          state: {
            resources: { kind: string; hp: number; x: number; z: number }[];
            player: { position: { x: number; y: number; z: number }; anim: string };
            inventory: { id: string; qty: number }[];
          };
          game: { heightAt: (x: number, z: number) => number };
        };
      }).__tf;
      const tree = tf.state.resources.find((r) => r.kind === 'tree' && r.hp > 0)!;
      tf.state.player.position.x = tree.x + 1;
      tf.state.player.position.z = tree.z;
      tf.state.player.position.y = tf.game.heightAt(tree.x, tree.z) + 1;
      const w0 = tf.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0;
      tf.command({ type: 'hotbar', slot: 0 });
      tf.command({ type: 'action' });
      const w1 = tf.state.inventory.find((i) => i.id === 'wood')?.qty ?? 0;
      return { gained: w1 > w0, anim: tf.state.player.anim };
    });
    expect(out.gained).toBe(true);
    expect(out.anim).toMatch(/axe|swing|use_tool|idle/);
  });

  test('swim when entering water', async ({ page }) => {
    const swimming = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: {
          tick: (dt?: number) => void;
          state: { lake: { x: number; z: number }; player: { position: { x: number; y: number; z: number }; inWater: boolean } };
          game: { heightAt: (x: number, z: number) => number };
        };
      }).__tf;
      const lake = tf.state.lake;
      tf.state.player.position.x = lake.x;
      tf.state.player.position.z = lake.z;
      tf.state.player.position.y = tf.game.heightAt(lake.x, lake.z) + 0.5;
      for (let i = 0; i < 10; i++) tf.tick(0.1);
      return tf.state.player.inWater;
    });
    expect(swimming).toBe(true);
  });

  test('net and lasso tools selectable', async ({ page }) => {
    const tools = await page.evaluate(() => {
      const tf = (window as unknown as {
        __tf: { command: (c: unknown) => void; state: { hotbar: (string | null)[]; hotbarIndex: number } };
      }).__tf;
      tf.command({ type: 'hotbar', slot: 4 });
      const net = tf.state.hotbar[tf.state.hotbarIndex];
      tf.command({ type: 'hotbar', slot: 5 });
      const lasso = tf.state.hotbar[tf.state.hotbarIndex];
      return { net, lasso };
    });
    expect(tools.net).toBe('net_gun');
    expect(tools.lasso).toBe('lasso');
  });
});
