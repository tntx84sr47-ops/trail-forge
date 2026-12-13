import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */

const PHONE_DRAWS = 146;

async function place(page: Page, how: { speed: number; mounted: boolean; second: boolean; shot: Record<string, unknown> | null; quality: 'low' | 'high'; cam: number[]; lift?: number }): Promise<void> {
  await page.evaluate((how) => {
    const w = window as any;
    const tf = w.__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'setQuality', q: how.quality });
    tf.command({ type: 'callHorse' });
    w.__tfHorseShot = how.shot;
    if (!w.__lookHook) {
      const orig = tf.game.tick.bind(tf.game);
      w.__lookHook = true;
      tf.game.tick = (dt: number) => {
        const g0 = w.__look;
        if (g0?.mounted) {
          const list0 = tf.state.horses as any[];
          const main0 = list0.find((q) => q.id === g0.id) ?? list0[0];
          if (main0) main0.mounted = true;
          tf.state.player.mounted = true;
          tf.state.player.anim = 'ride_horse';
        }
        orig(dt);
        const g = w.__look;
        if (!g) return;
        const list = tf.state.horses as any[];
        const main = list.find((q) => q.id === g.id) ?? list[0];
        if (!main) return;
        const step = Math.min(0.05, Math.max(0, dt));
        g.z = (g.z ?? -12) + g.speed * step;
        const ground = tf.game.heightAt(8, g.z);
        main.x = 8; main.z = g.z; main.y = ground; main.yaw = g.yaw; main.summoned = true; main.follow = 'stay';
        main.mounted = g.mounted; main.dashT = g.speed > 6 ? 8 : 0;
        if (g.second) {
          let other = list.find((q) => q.id === 'look-b');
          if (!other) { other = { ...main, id: 'look-b' }; list.push(other); }
          const g2 = tf.game.heightAt(12, g.z);
          other.x = 12; other.z = g.z; other.y = g2; other.yaw = g.yaw; other.summoned = true; other.follow = 'stay';
          other.mounted = false; other.dashT = 0;
        }
        const p = tf.state.player;
        p.velocity.x = 0; p.velocity.z = 0;
        const lift = g.lift || 0;
        main.y = ground + lift;
        if (g.mounted) {
          p.position.x = 8; p.position.z = g.z; p.position.y = ground + lift + 1.7; p.yaw = g.yaw;
          p.mounted = true; p.anim = 'ride_horse';
        } else {
          p.position.x = 5; p.position.z = g.z; p.position.y = ground + 1.7; p.yaw = 0;
          p.mounted = false; if (p.anim === 'ride_horse') p.anim = 'idle';
        }
        if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
        document.querySelectorAll('button').forEach((b) => { if (/skip/i.test(b.textContent || '')) (b as HTMLButtonElement).click(); });
        const c = g.cam as number[];
        tf.camAt([8 + c[0], ground + c[1], g.z + c[2]], [8 + c[3], ground + c[4], g.z + c[5]]);
      };
    }
    const arm = () => {
      const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      if (!hr) return false;
      w.__look = { id: hr.id, z: -12, speed: how.speed, mounted: how.mounted, second: how.second, yaw: how.cam[6] ?? 0.5, cam: how.cam, lift: how.lift ?? 0 };
      return true;
    };
    if (!arm()) {
      const wait = setInterval(() => { if (arm()) clearInterval(wait); }, 200);
    }
  }, how);
}

test('two horses at camp stay inside the phone draw budget', async () => {
  test.setTimeout(120000);
  const off = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=0');
  try {
    await place(off.page, { speed: 0, mounted: false, second: true, shot: null, quality: 'low', cam: [7, 2.6, 3.5, 2, 1.2, 0, 0.35] });
    await off.page.waitForTimeout(2500);
    const before = await off.page.evaluate(() => ({
      draws: (window as any).__tf.sceneInfo().drawCalls,
      tris: (window as any).__tf.sceneInfo().triangles,
      lods: (window as any).__tfHorseLods,
    }));
    console.log('lod off', JSON.stringify(before));
    await off.page.screenshot({ path: 'docs/shots/horse-lod-before-956x440.png' });
    (globalThis as any).__lodBefore = before;
  } finally { await off.browser.close(); }

  const on = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1');
  try {
    await place(on.page, { speed: 0, mounted: false, second: true, shot: null, quality: 'low', cam: [7, 2.6, 3.5, 2, 1.2, 0, 0.35] });
    await on.page.waitForTimeout(2500);
    const after = await on.page.evaluate(() => ({
      draws: (window as any).__tf.sceneInfo().drawCalls,
      tris: (window as any).__tf.sceneInfo().triangles,
      lods: (window as any).__tfHorseLods,
    }));
    console.log('lod on', JSON.stringify(after));
    expect(after.lods?.far?.tris ?? 0).toBeGreaterThan(200);
    expect(after.lods?.far?.tris ?? 99999).toBeLessThan(after.lods?.near?.tris ?? 0);
    expect(after.draws).toBeLessThanOrEqual(PHONE_DRAWS);
    expect(after.draws).toBeLessThanOrEqual((globalThis as any).__lodBefore.draws);
    await on.page.screenshot({ path: 'docs/shots/horse-lod-after-956x440.png' });
  } finally { await on.browser.close(); }
});

test('close frames: face, gallop mane, dust, jump', async () => {
  test.setTimeout(120000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=near');
  try {
    await place(page, { speed: 0, mounted: false, second: false, shot: { blink: 0.8 }, quality: 'high', lift: 0.4, cam: [1.55, 2.15, -1.35, 0.15, 1.9, -0.55, 0.2] });
    await page.waitForTimeout(1800);
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/skip all/i.test(b.textContent || '')) (b as HTMLButtonElement).click(); }));
    await page.screenshot({ path: 'docs/shots/horse-head-956x440.png' });

    await place(page, { speed: 8, mounted: false, second: false, shot: { phase: 0.22 }, quality: 'high', lift: 0.55, cam: [2.6, 2.05, -0.4, 0.1, 1.72, 0, 0.1] });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'docs/shots/horse-mane-gallop-956x440.png' });

    await place(page, { speed: 8, mounted: false, second: false, shot: { phase: 0.4, dust: true }, quality: 'high', lift: 0.45, cam: [3.6, 1.55, 0.25, 0.05, 0.85, 0, 0.1] });
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/skip all/i.test(b.textContent || '')) (b as HTMLButtonElement).click(); }));
    await page.screenshot({ path: 'docs/shots/horse-dust-956x440.png' });

    await place(page, { speed: 5, mounted: true, second: false, shot: { jump: 0.5 }, quality: 'high', cam: [4.4, 2.05, 0.35, 0, 1.55, 0, 0.05] });
    await page.waitForTimeout(900);
    await page.evaluate(() => document.querySelectorAll('button').forEach((b) => { if (/skip all/i.test(b.textContent || '')) (b as HTMLButtonElement).click(); }));
    const seat = await page.evaluate(() => ({
      seat: (window as any).__tfRiderSeat?.() ?? null,
      raw: (window as any).__tfSeatRaw,
      mounted: (window as any).__tfFxMounted,
      jump: (window as any).__tfHorseFx?.jump,
      shot: (window as any).__tfHorseShot,
    }));
    console.log('jump seat', JSON.stringify(seat));
    await page.screenshot({ path: 'docs/shots/horse-jump-956x440.png' });
    expect(seat.shot?.jump).toBe(0.5);
    expect(seat.jump).toBeCloseTo(0.5);
    expect(seat.seat?.live).toBe(true);
    expect(seat.raw ?? 0).toBeGreaterThan(0.25);
  } finally { await browser.close(); }
});
