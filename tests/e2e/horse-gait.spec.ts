import { test, expect, type Page } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Side-on horse at 956×440. `speed` is m/s along +Z, applied inside the game tick so the rig's frame dt matches. */
async function runHorse(page: Page, speed: number, mounted: boolean): Promise<void> {
  await page.evaluate(({ speed, mounted }) => {
    const w = window as any;
    const tf = w.__tf;
    document.getElementById('tutSkip')?.click();
    tf.command({ type: 'setQuality', q: 'high' });
    if (!w.__hgScenes) {
      w.__hgScenes = setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    }
    tf.command({ type: 'callHorse' });
    if (!w.__hgHook) {
      const orig = tf.game.tick.bind(tf.game);
      w.__hgHook = orig;
      tf.game.tick = (dt: number) => {
        orig(dt);
        const g = w.__hg;
        if (!g) return;
        const horse = tf.state.horses.find((q: any) => q.id === g.id);
        if (!horse) return;
        const step = Math.min(0.05, Math.max(0, dt));
        g.z = (g.z ?? 6) + g.speed * step;
        g.x = 8;
        const ground = tf.game.heightAt(g.x, g.z);
        // Lifted clear of the camp grass so a still frame shows the hooves.
        horse.x = g.x; horse.z = g.z; horse.y = ground + 1.15; horse.yaw = 0; horse.summoned = true; horse.follow = 'stay';
        const p = tf.state.player;
        p.position.x = g.x; p.position.z = g.z; p.position.y = ground + 2.3; p.yaw = 0; p.velocity.x = 0; p.velocity.z = 0;
        if (g.mounted) { horse.mounted = true; p.mounted = true; p.anim = 'ride_horse'; horse.dashT = 8; }
        else { horse.mounted = false; if (p.anim === 'ride_horse') p.anim = 'idle'; p.mounted = false; horse.dashT = 0; }
        tf.camAt([g.x + 4.6, ground + 2.2, g.z], [g.x, ground + 1.75, g.z]);
      };
    }
    const arm = () => {
      const hr = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
      if (!hr) return false;
      w.__hg = { x: 8, z: -12, speed, mounted, id: hr.id };
      return true;
    };
    if (!arm()) {
      const wait = setInterval(() => { if (arm()) clearInterval(wait); }, 200);
    }
  }, { speed, mounted });
}

async function gaitOf(page: Page): Promise<{ gait: string; speed: number; suspension: number; bob: number } | null> {
  return page.evaluate(() => {
    const g = (window as any).__tfHorseGait;
    return g ? { gait: g.gait, speed: g.speed, suspension: g.suspension, bob: g.bob } : null;
  });
}

test('horse gallop before the gait clock', async () => {
  test.setTimeout(180_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=near&horsegait=0&horseloin=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await runHorse(page, 9, false);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'docs/shots/horse-gait-gallop-before-956x440.png' });
  await page.screenshot({ path: 'docs/shots/horse-loin-straight-956x440.png' });
  console.log('unsplit', JSON.stringify(await page.evaluate(() => (window as any).__tfHorseAnatomy)));
  expect(errs, errs.join('\n')).toEqual([]);
  await browser.close();
});

test('horse walk trot canter gallop and the rider', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0&gpu=1&horselod=near');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));

  // Commanded speeds sit inside each band even if the frame clock measures ~80% of them.
  // The frame calls the game tick more than once per drawn step, so a commanded 1 m/s
  // is read by the rig at about 3 m/s. These commands land inside each gait band.
  const shots: { speed: number; gait: string; lo: number; hi: number; file: string }[] = [
    { speed: 1.0, gait: 'walk', lo: 0.4, hi: 1.65, file: 'docs/shots/horse-gait-walk-956x440.png' },
    { speed: 2.6, gait: 'trot', lo: 2.4, hi: 3.45, file: 'docs/shots/horse-gait-trot-956x440.png' },
    { speed: 5.2, gait: 'canter', lo: 4.5, hi: 6.9, file: 'docs/shots/horse-gait-canter-956x440.png' },
    { speed: 9.0, gait: 'gallop', lo: 7.2, hi: 13, file: 'docs/shots/horse-gait-gallop-after-956x440.png' },
  ];
  for (const shot of shots) {
    await runHorse(page, shot.speed, false);
    await page.waitForTimeout(2000);
    const seen: string[] = [];
    let last: { gait: string; speed: number } | null = null;
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(200);
      last = await gaitOf(page);
      seen.push(last ? `${last.gait}@${last.speed.toFixed(2)}` : 'none');
    }
    await page.screenshot({ path: shot.file });
    if (shot.gait === 'gallop') await page.screenshot({ path: 'docs/shots/horse-loin-round-956x440.png' });
    expect(last, seen.join(' ')).toBeTruthy();
    expect(last!.gait, seen.join(' ')).toBe(shot.gait);
    expect(last!.speed, seen.join(' ')).toBeGreaterThan(shot.lo);
    expect(last!.speed, seen.join(' ')).toBeLessThan(shot.hi);
  }

  // Gallop suspension is a real part of the cycle, not a pose that stays airborne.
  await runHorse(page, 9, false);
  const air: number[] = [];
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(80);
    const g = await gaitOf(page);
    if (g) air.push(g.suspension);
  }
  expect(air.some((v) => v > 0.5)).toBe(true);
  expect(air.some((v) => v === 0)).toBe(true);
  await page.screenshot({ path: 'docs/shots/horse-gait-gallop-suspension-956x440.png' });

  await runHorse(page, 9, true);
  await page.waitForTimeout(1200);
  const seat = await page.evaluate(() => (window as any).__tfRiderSeat?.() ?? null);
  expect(seat?.live).toBe(true);
  await page.screenshot({ path: 'docs/shots/horse-gait-rider-956x440.png' });

  const detail = await page.evaluate(() => (window as any).__tfHorseAnatomy ?? null);
  console.log('horse anatomy', JSON.stringify(detail));
  expect(errs, errs.join('\n')).toEqual([]);
  await browser.close();
});
