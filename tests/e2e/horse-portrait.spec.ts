import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */

async function hideUi(page: Page): Promise<void> {
  await page.addStyleTag({
    content: '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn, #ui-root { visibility: hidden !important; }',
  });
}

async function arm(page: Page, how: { speed: number; mounted: boolean; shot: Record<string, unknown> | null; cam: number[]; lift?: number; coat?: string; marking?: string }): Promise<void> {
  await page.evaluate((how) => {
    const w = window as any;
    const tf = w.__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'setQuality', q: 'high' });
    tf.command({ type: 'callHorse' });
    w.__tfHorseShot = how.shot;
    if (!w.__portHook) {
      const orig = tf.game.tick.bind(tf.game);
      w.__portHook = true;
      tf.game.tick = (dt: number) => {
        const g = w.__port;
        if (g?.mounted) {
          const list = tf.state.horses as any[];
          const main = list.find((q) => q.id === g.id) ?? list[0];
          if (main) main.mounted = true;
          tf.state.player.mounted = true;
          tf.state.player.anim = 'ride_horse';
        }
        orig(dt);
        if (!g) return;
        const list = tf.state.horses as any[];
        const main = list.find((q) => q.id === g.id) ?? list[0];
        if (!main) return;
        const step = Math.min(0.05, Math.max(0, dt));
        g.z = (g.z ?? -14) + g.speed * step;
        const ground = tf.game.heightAt(8, g.z);
        main.x = 8; main.z = g.z; main.y = ground + (g.lift || 0); main.yaw = g.yaw; main.summoned = true; main.follow = 'stay';
        main.mounted = !!g.mounted; main.dashT = g.speed > 6 ? 8 : 0;
        if (g.coat) {
          const life = (tf.state.horseLife ??= { ids: {} });
          const ident = (life.ids[main.id] ??= { id: main.id, coat: 'bay', marking: 'none', height: 1.55, build: 0.5, arch: 'trail', sex: 'mare', temper: 'calm', born: 0, name: 0, owner: null, herd: null, care: { food: 80, water: 80, rest: 80, hooves: 80 } });
          ident.coat = g.coat;
          ident.marking = g.marking || 'none';
        }
        const p = tf.state.player;
        p.velocity.x = 0; p.velocity.z = 0;
        if (g.mounted) {
          p.position.x = 8; p.position.z = g.z; p.position.y = ground + (g.lift || 0) + 1; p.yaw = g.yaw;
          p.mounted = true; p.anim = 'ride_horse';
        } else {
          p.position.x = 2; p.position.z = g.z + 5; p.position.y = ground + 1; p.yaw = 0;
          p.mounted = false; if (p.anim === 'ride_horse') p.anim = 'idle';
        }
        if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
        const c = g.cam as number[];
        tf.camAt([8 + c[0], ground + c[1], g.z + c[2]], [8 + c[3], ground + c[4], g.z + c[5]]);
      };
    }
    const ready = () => {
      const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      if (!hr) return false;
      w.__port = { id: hr.id, z: -14, speed: how.speed, mounted: how.mounted, yaw: how.cam[6] ?? 0.2, cam: how.cam, lift: how.lift ?? 0.45, coat: how.coat, marking: how.marking };
      return true;
    };
    if (!ready()) {
      const wait = setInterval(() => { if (ready()) clearInterval(wait); }, 200);
    }
  }, how);
}

test('portrait, rider gallop, coats, and the jump seat', async () => {
  test.setTimeout(150000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=near');
  try {
    await hideUi(page);
    await arm(page, { speed: 0, mounted: false, shot: { blink: 0.4 }, cam: [1.25, 2.0, 1.9, 0.05, 1.88, 0.75, 0.1], lift: 0.55 });
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'docs/shots/horse-portrait-956x440.png' });

    await arm(page, { speed: 8, mounted: true, shot: { phase: 0.28 }, cam: [4.5, 2.15, 0.2, 0, 1.65, 0, 0.08], lift: 0.45 });
    await page.waitForTimeout(1600);
    await page.screenshot({ path: 'docs/shots/horse-rider-gallop-956x440.png' });

    await arm(page, { speed: 0, mounted: false, shot: null, cam: [3.4, 1.9, 0.35, 0, 1.45, 0, 0.2], lift: 0.5, coat: 'black', marking: 'blaze' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'docs/shots/horse-coat-black-956x440.png' });

    await arm(page, { speed: 0, mounted: false, shot: null, cam: [3.4, 1.9, 0.35, 0, 1.45, 0, 0.2], lift: 0.5, coat: 'grey', marking: 'socks' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'docs/shots/horse-coat-grey-956x440.png' });

    await arm(page, { speed: 0, mounted: false, shot: null, cam: [3.4, 1.9, 0.35, 0, 1.45, 0, 0.2], lift: 0.5, coat: 'bay', marking: 'blaze' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'docs/shots/horse-coat-bay-956x440.png' });

    await arm(page, { speed: 5, mounted: true, shot: { jump: 0.5 }, cam: [4.4, 2.05, 0.3, 0, 1.55, 0, 0.05], lift: 0 });
    await page.waitForTimeout(1500);
    const seat = await page.evaluate(() => (window as any).__tfRiderSeat?.() ?? null);
    console.log('frame seat', JSON.stringify(seat));
    expect(seat?.live).toBe(true);
    expect(seat?.y ?? 0).toBeGreaterThan(0.35);
  } finally { await browser.close(); }
});
