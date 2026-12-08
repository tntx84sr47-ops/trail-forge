/* SQ1 (S-3fd4737) — the child's squire spot on her own phone (real client, 956x440 and 844x390, Family).
   This phone plays the child (solo child body: combat.kid = 1); a grown-up member stands in the room (a slice, as a room
   sync would put it); Tinnik is up 10 m in front of the grown-up. The child's screen shows a soft gold ring 2.5 m behind
   the grown-up (away from the boss) and the line «Stand behind the grown-up — hand them things» once; standing in it
   marks `at`. Nothing else changes (no timer, no blame). Shots: docs/shots/sq1-squire-<w>x<h>.png. */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';
import { SLICE_KEYS } from '../../shared/types.ts';

/* eslint-disable @typescript-eslint/no-explicit-any */
for (const vp of [{ width: 956, height: 440 }, { width: 844, height: 390 }]) {
  test(`SQ1: the squire ring behind the grown-up (${vp.width}x${vp.height})`, async () => {
    test.setTimeout(120_000);
    const { browser, page } = await launch(vp);
    await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
    await page.evaluate((KEYS) => {
      document.getElementById('tutSkip')?.click();
      const tf = (window as any).__tf;
      const st = tf.state;
      st.familyMode = true;
      st.timeOfDay = 0.5;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      if (st.story) st.story.card = null;
      for (const a of st.animals) a.x += 500;
      Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
      st.pet.task = 'idle';
      st.combat.mobs.length = 0;
      st.combat.kid = 1; // this phone is the child
      const p = st.player.position;
      // the grown-up, 3 m ahead of the child
      const ax = p.x + 3, az = p.z + 3; // the grown-up, 3 m ahead and 3 m aside: the child is not on the spot yet
      // a whole member slice (every SLICE_KEYS field + input), as addPlayer / a room sync makes it
      const sl: any = { input: { moveX: 0, moveZ: 0, wantJump: false, walkDriven: false } };
      for (const k of KEYS) sl[k] = JSON.parse(JSON.stringify(st[k] ?? null));
      sl.inventory = [];
      st.slices.dad = sl;
      Object.assign(st.slices.dad.player.position, { x: ax, y: tf.heightAt(ax, az), z: az });
      st.players.dad = { id: 'dad', profile: 'adult', char: 'hero', online: true, host: false };
      // the boss 10 m beyond the grown-up
      const bx = ax, bz = az + 10;
      st.combat.bosses = st.combat.bosses ?? [];
      st.combat.seq = (st.combat.seq ?? 0) + 1;
      st.combat.bosses.push({ uid: `b${st.combat.seq}`, id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 0, cur: null, home: { x: bx, z: bz }, hits: 0 });
      tf.command({ type: 'look', yaw: 0, pitch: 0.35 });
      const hold = () => {
        const b = st.combat.bosses.find((q: any) => q.id === 'boss_tinnik');
        if (b) { b.x = bx; b.z = bz; b.mode = 'idle'; }
        const d = st.slices.dad?.player.position;
        if (d) { d.x = ax; d.z = az; }
        requestAnimationFrame(hold);
      };
      hold();
    }, [...SLICE_KEYS] as string[]);
    await expect.poll(() => page.evaluate(() => (window as any).__tfB1.squire.shown), { timeout: 10_000 }).toBe(true);
    expect(await page.evaluate(() => (window as any).__tfB1.squire.at)).toBe(false);
    const s = await page.evaluate(() => ({ ...(window as any).__tfB1.squire, dad: { ...(window as any).__tf.state.slices.dad.player.position } }));
    console.log('SQ1', JSON.stringify(s));
    expect(Math.hypot(s.x - s.dad.x, s.z - s.dad.z)).toBeCloseTo(2.5, 1);
    expect(s.z).toBeLessThan(s.dad.z); // behind the grown-up, away from the boss
    await expect.poll(() => page.evaluate(() => (window as any).__tfB1.squire.lines), { timeout: 20_000 }).toBe(1); // after the boss name card (a priority line)
    expect(await page.locator('#b1DungeonBanner').textContent()).toMatch(/grown-up|взрослым/);
    // step into the ring
    await page.evaluate(([x, z]) => {
      const tf = (window as any).__tf;
      const p = tf.state.player.position;
      p.x = x; p.z = z; p.y = tf.heightAt(x, z) + 0.1;
    }, [s.x, s.z]);
    await expect.poll(() => page.evaluate(() => (window as any).__tfB1.squire.at), { timeout: 5000 }).toBe(true);
    await page.evaluate(([x, z]) => {
      const p = (window as any).__tf.state.player.position;
      p.x = x - 1.5; p.z = z - 4; // a few steps back so the camera shows the ring
      (window as any).__tf.command({ type: 'look', yaw: Math.atan2(1.5, 4), pitch: 0.55 });
    }, [s.x, s.z]);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `docs/shots/sq1-squire-${vp.width}x${vp.height}.png` });
    expect(await page.evaluate(() => (window as any).__tfB1.squire.lines)).toBe(1); // said once
    await browser.close();
  });
}
