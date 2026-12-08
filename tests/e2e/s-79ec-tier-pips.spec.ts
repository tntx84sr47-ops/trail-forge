/* S-79ec6c1 — real client 956x440, Family: a Tinnik met as rematch 2 shows two warm-amber pips inside its meter ring;
   a first-meeting boss shows none. Shot: docs/shots/tier-pips-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-79ec6c1: rematch tier pips in the boss meter ring', async () => {
  test.setTimeout(120_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    localStorage.setItem('tf.b1.firstFightHint', '1');
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs.length = 0;
    const mk = (uid: string, dx: number, dz: number, tier?: number) => {
      const bx = p.x + dx, bz = p.z + dz;
      const b: any = { uid, id: 'boss_tinnik', x: bx, y: tf.heightAt(bx, bz), z: bz, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 99, cur: null, home: { x: bx, z: bz }, hits: 0 };
      if (tier) b.tier = tier;
      return b;
    };
    st.combat.bosses = [mk('qa_t2', 1.5, 10, 2), mk('qa_t0', -14, 30)];
    tf.command({ type: 'look', yaw: 0.1, pitch: -0.7 });
    const hold = () => {
      for (const b of st.combat.bosses ?? []) { b.x = b.home.x; b.z = b.home.z; b.mode = 'idle'; b.next = 99; }
      requestAnimationFrame(hold);
    };
    hold();
  });
  const pips = () => page.evaluate(() => {
    const out: Record<string, number> = {};
    for (const l of (window as any).__tfB1.layers()) l.traverse?.((o: any) => { if (o.name === 'b1TierPips') out[`n${o.children.length / 2}`] = (out[`n${o.children.length / 2}`] ?? 0) + 1; });
    return { rows: out, stats: (window as any).__tfB1.tierPips };
  });
  await expect.poll(async () => (await pips()).stats.shown, { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  const r = await pips();
  console.log('pips', JSON.stringify(r));
  expect(r.rows).toEqual({ n2: 1 }); // one row of 2 pips (rematch 2), none on the first-meeting boss
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/shots/tier-pips-956x440.png' });
  await browser.close();
});
