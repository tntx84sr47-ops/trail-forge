import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

/**
 * T-36 W8 — dungeon spaces of world v2 on the real client: stand at a coastal dungeon door (mangrove maze) and at the
 * lake lantern of the flooded shrine; the ground there is dry (the player stands, not wades) and the dungeon run
 * starts at the door. Shots: docs/shots/world2-w8-{mangrove-door,shrine-lantern}.png.
 */
const VP = { width: 956, height: 440 };
type TF = { state: any; tick: (dt: number) => void; goCamp: () => void }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function standAt(page: Page, x: number, z: number, yawTo: { x: number; z: number }) {
  await page.evaluate(
    ([x, z, tx, tz]) => {
      const t = (window as unknown as { __tf: TF }).__tf;
      const p = t.state.player;
      p.position.x = x;
      p.position.z = z;
      p.yaw = Math.atan2(tx - x, tz - z);
      for (let i = 0; i < 10; i++) t.tick(0.05);
    },
    [x, z, yawTo.x, yawTo.z] as const,
  );
  await page.waitForTimeout(6000); // the camera follows a long teleport over a few seconds at SwiftShader fps
}

test('world2-w8: a coastal dungeon door and the shrine lantern stand on dry ground; the run starts at the door', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch(VP, '?world=2');
  await page.addStyleTag({ content: '#q1-scene{display:none!important}' });
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  const mod = '/@fs' + path.resolve('shared/world/spaces.ts');
  const seed = await page.evaluate(() => (window as unknown as { __tf: TF }).__tf.state.seed as number);
  const sp = await page.evaluate(
    async ([mod, seed]) => {
      const { world2Spaces, spaceSlot } = await import(/* @vite-ignore */ mod as string);
      const s = world2Spaces(seed, 'moontrail');
      const mangrove = s.dungeons.find((d: { id: string }) => d.id === 'mangrove_maze');
      const shrine = s.dungeons.find((d: { id: string }) => d.id === 'flooded_shrine');
      return { door: mangrove.door, boss: { x: mangrove.x, z: mangrove.z }, lantern: spaceSlot(shrine, 'lantern:lake'), shrineBoss: { x: shrine.x, z: shrine.z } };
    },
    [mod, seed] as const,
  );

  await standAt(page, sp.door.x + (sp.door.x - sp.boss.x) * 0.05, sp.door.z + (sp.door.z - sp.boss.z) * 0.05, sp.boss);
  const atDoor = await page.evaluate(() => {
    const t = (window as unknown as { __tf: TF }).__tf;
    return { y: t.state.player.position.y as number, swim: !!t.state.player.swimming, run: !!t.state.combat?.dungeons?.mangrove_maze?.run };
  });
  await page.screenshot({ path: 'docs/shots/world2-w8-mangrove-door.png' });
  expect(atDoor.swim).toBe(false);
  expect(atDoor.run).toBe(true); // 3.5 m out from the door: inside the 6 m door circle

  await standAt(page, sp.lantern.x + (sp.lantern.x - sp.shrineBoss.x) * 0.3, sp.lantern.z + (sp.lantern.z - sp.shrineBoss.z) * 0.3, sp.shrineBoss);
  const atLantern = await page.evaluate(() => !!(window as unknown as { __tf: TF }).__tf.state.player.swimming);
  await page.screenshot({ path: 'docs/shots/world2-w8-shrine-lantern.png' });
  expect(atLantern).toBe(false);
  console.log(`mangrove door ${sp.door.x.toFixed(0)},${sp.door.z.toFixed(0)} y ${atDoor.y.toFixed(1)}; lake lantern ${sp.lantern.x.toFixed(0)},${sp.lantern.z.toFixed(0)}`);
  await browser.close();
});
