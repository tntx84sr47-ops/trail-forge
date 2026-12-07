/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H7 in the real game: the camp's hitching rail is drawn (posts, bar, water trough); with two own horses on
 * your rope a chip "Tie up <name> +1" appears at the rail; the tap ties both side by side (short tie ropes to the bar)
 * and empties the rope; walking away they stay; "Untie from the rail (2)" frees them. Time is driven by ticks.
 * 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h7-hitch-956x440.png.
 */
test('hitching rail: tie the string at the camp rail, they stay, untie', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    for (let k = 0; k < 10; k++) tf.tick(0.1);
    const rail = tf.state.horseLife?.rails?.find((q: any) => q.id === 'rail:camp');
    if (!rail) return null;
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    const me = tf.state.activeId;
    for (const h of tf.state.horses) if (h.tamed) { h.x += 400; h.follow = 'stay'; }
    const pick = tf.state.horses.filter((h: any) => !h.tamed).slice(0, 2);
    // stand 3 m in front of the rail, facing it
    const f = { x: Math.sin(rail.yaw), z: Math.cos(rail.yaw) };
    p.x = rail.x + f.x * 3;
    p.z = rail.z + f.z * 3;
    p.y = tf.heightAt(p.x, p.z) + 1;
    pick.forEach((h: any, i: number) => {
      h.tamed = true;
      h.follow = 'stay';
      Object.assign(tf.state.horseLife.ids[h.id], { owner: me, herd: null, born: -60, stable: null });
      h.x = p.x + 1.5 + i;
      h.z = p.z + 1.5;
      h.y = tf.heightAt(h.x, h.z);
      tf.command({ type: 'horseLead', horse: h.id, on: true });
    });
    for (let k = 0; k < 5; k++) tf.tick(0.1);
    return { ids: pick.map((h: any) => h.id), rails: tf.state.horseLife.rails.length };
  });
  expect(r).not.toBeNull();
  const chips = page.locator('#tf-lead-chips');
  await expect(chips.locator('[data-lead="hitch"]')).toContainText(/\+1/);
  expect(await page.evaluate(() => (window as any).__tfRopes.rails)).toBe(r!.rails);
  await chips.locator('[data-lead="hitch"]').tap();
  await expect(chips.locator('[data-lead="unhitch"]')).toContainText('2');
  const tied = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    await new Promise((res) => setTimeout(res, 300));
    const hl = tf.state.horseLife;
    // camera: step back and look at the rail
    const rail = hl.rails.find((q: any) => q.id === 'rail:camp');
    const f = { x: Math.sin(rail.yaw), z: Math.cos(rail.yaw) };
    const p = tf.state.player.position;
    // pick the viewpoint 5 m out whose line of sight to the rail has no tree or rock near it
    let best = { x: 0, z: 0, score: -1 };
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const vx = rail.x + Math.sin(a) * 5, vz = rail.z + Math.cos(a) * 5;
      let score = 99;
      for (const n of tf.state.resources) {
        for (let t = 0.15; t <= 1; t += 0.1) score = Math.min(score, Math.hypot(n.x - (rail.x + (vx - rail.x) * t), n.z - (rail.z + (vz - rail.z) * t)));
      }
      if (score > best.score) best = { x: vx, z: vz, score };
    }
    p.x = best.x;
    p.z = best.z;
    p.y = tf.heightAt(p.x, p.z) + 1;
    tf.state.player.yaw = Math.atan2(rail.x - p.x, rail.z - p.z);
    const side = { x: f.z, z: -f.x };
    const adam = tf.state.companion;
    if (adam) { adam.x = p.x - side.x * 30; adam.z = p.z - side.z * 30; } // the helper would stand in the way
    for (let k = 0; k < 20; k++) tf.tick(0.1);
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.dialog = null;
    return { hitched: Object.keys(hl.hitched ?? {}).length, rope: (hl.lead?.[tf.state.activeId] ?? []).length, segs: (window as any).__tfRopes.segments };
  });
  expect(tied).toEqual({ hitched: 2, rope: 0, segs: 2 });
  const skip = page.getByRole('button', { name: /^(Skip|Пропустить)$/ });
  for (let k = 0; k < 4 && (await skip.isVisible().catch(() => false)); k++) {
    await skip.tap();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/shots/world-wq3-h7-hitch-956x440.png' });
  // walk away: they stay
  const stay = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const ids = Object.keys(tf.state.horseLife.hitched);
    const at = ids.map((id: string) => { const h = tf.state.horses.find((q: any) => q.id === id); return [h.x, h.z]; });
    tf.state.player.position.x += 40;
    for (let k = 0; k < 60; k++) tf.tick(0.1);
    return ids.every((id: string, i: number) => { const h = tf.state.horses.find((q: any) => q.id === id); return Math.hypot(h.x - at[i][0], h.z - at[i][1]) < 0.2; });
  });
  expect(stay).toBe(true);
  // back at the rail: untie
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const rail = tf.state.horseLife.rails.find((q: any) => q.id === 'rail:camp');
    const p = tf.state.player.position;
    p.x = rail.x + Math.sin(rail.yaw) * 3;
    p.z = rail.z + Math.cos(rail.yaw) * 3;
    for (let k = 0; k < 3; k++) tf.tick(0.1);
  });
  await chips.locator('[data-lead="unhitch"]').tap();
  await expect.poll(() => page.evaluate(() => Object.keys((window as any).__tf.state.horseLife.hitched ?? {}).length)).toBe(0);
  await browser.close();
});
