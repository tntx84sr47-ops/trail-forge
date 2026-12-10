import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ART-INT-2: the dungeon kit stands in the live world (door threshold + room pads and broken walls), on (default) and off (?dungeonart=0). */
for (const [name, q] of [['on', ''], ['off', '?dungeonart=0']] as const) {
  test(`dungeon art ${name}`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    await page.evaluate(() => { document.getElementById('tutSkip')?.click(); const st = (window as any).__tf.state; if (st.quests?.scenes) st.quests.scenes.length = 0; if (st.story) st.story.card = null; });
    const g = await page.evaluate(() => { const tf = (window as any).__tf; const dg = (window as any).__tfB1.dg('flooded_shrine', tf.state); return dg ? { door: dg.door, boss: dg.boss, rooms: dg.rooms.map((r: any) => ({ x: r.x, z: r.z })) } : null; });
    expect(g).not.toBeNull();
    // stand 14 m short of the door, looking at it, then walk to the first room
    const spots = [{ x: g!.door.x, z: g!.door.z, back: 14 }, { x: g!.rooms[0].x, z: g!.rooms[0].z, back: 10 }];
    for (const [i, s] of spots.entries()) {
      await page.evaluate(({ s }) => {
        const tf = (window as any).__tf; const st = tf.state; const l = Math.hypot(s.x, s.z) || 1;
        const bx = s.x + (s.x / l) * s.back, bz = s.z + (s.z / l) * s.back; // away from the camp = outside the dungeon side? either side is fine for a shot
        st.player.position.x = bx; st.player.position.z = bz; st.player.position.y = tf.game.heightAt(bx, bz);
        st.player.yaw = Math.atan2(s.x - bx, s.z - bz);
        const gy = tf.game.heightAt(s.x, s.z); tf.camAt([bx, tf.game.heightAt(bx, bz) + 3, bz], [s.x, gy + 1.5, s.z]); // real shot: __tf.camAt pins the render camera
      }, { s });
      await page.waitForTimeout(9000);
      const built = await page.evaluate(() => (window as any).__tfDungeonArt?.built ?? 0);
      if (name === 'on') expect(built).toBeGreaterThan(0); else expect(built).toBe(0);
      await page.screenshot({ path: `test-results/lead-dungeon-art-${name}-${i}.png` });
    }
    await browser.close();
  });
}
