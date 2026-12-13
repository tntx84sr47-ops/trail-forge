/* CQ3-4 — Hardcore, real client (956x440): hammer in hand in front of a boss, six real taps on Strike break its
   poise and it staggers (a `stagger` boss event with how = break). The poise chip counts the blows ("Poise ●●●○○○")
   and the banner calls "Poise broken — everyone hit it now!".
   Shot: docs/shots/cq3-hammer-poise-956x440.png (the boss staggered, the banner line up). */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { launchQuiet } from './helpers/quiet-hints'; // ==== LIVEOPS ==== E2E-SWEEP-REST: one-time tips took the banner this spec reads

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('CQ3-4: six hammer blows break a boss poise — it staggers', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launchQuiet(VP); // ==== LIVEOPS ====
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    st.timeOfDay = 0.5;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    const p = st.player.position;
    st.combat.mobs.length = 0;
    st.combat.bosses = [];
    if (!st.inventory.some((r: any) => r.id === 'hammer')) st.inventory.push({ id: 'hammer', qty: 1 });
    if (!st.hotbar.includes('hammer')) tf.command({ type: 'setHotbarItem', slot: 3, itemId: 'hammer' });
    tf.command({ type: 'hotbar', slot: st.hotbar.indexOf('hammer') });
    tf.command({ type: 'look', yaw: 0.6, pitch: -0.2 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    const x = p.x + Math.sin(0.6) * 3;
    const z = p.z + Math.cos(0.6) * 3;
    st.combat.seq = (st.combat.seq ?? 0) + 1;
    st.combat.bosses.push({ uid: `b${st.combat.seq}`, id: 'boss_tinnik', x, y: tf.heightAt(x, z), z, yaw: Math.PI, mode: 'idle', t: 0, bar: 1e6, barMax: 1e6, phase: 1, next: 0, cur: null, home: { x, z }, hits: 0 });
    (window as any).__poise = { breaks: 0 };
  });
  // keep the hero facing the boss at 2.2 m, then six real Strike taps spaced past the 0.7 s hammer pace
  const face = () =>
    page.evaluate(() => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const b = st.combat.bosses.find((q: any) => q.id === 'boss_tinnik');
      const p = st.player.position;
      p.x = b.x - Math.sin(0.6) * 2.2;
      p.z = b.z - Math.cos(0.6) * 2.2;
      p.y = tf.heightAt(p.x, p.z) + 0.1;
      tf.command({ type: 'look', yaw: 0.6, pitch: -0.2 });
      return { mode: b.mode, poise: b.poise ?? null };
    });
  await face();
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLElement | null)?.hidden, null, { timeout: 8_000 });
  const box = (await page.locator('#b1Strike').boundingBox())!;
  let staggered = false;
  const log: unknown[] = [];
  const chips: string[] = [];
  for (let i = 0; i < 14 && !staggered; i++) {
    await face();
    await tap(cdp, { x: box.x + box.width / 2, y: box.y + box.height / 2 });
    await page.waitForTimeout(820);
    const s = await face();
    log.push(s);
    chips.push(await page.evaluate(() => { const el = document.getElementById('b1PoiseChip'); return el && !el.hidden ? el.textContent ?? '' : ''; }));
    if (s.poise && s.poise.cd > 0) staggered = true; // a poise break (not the boss's own stagger)
  }
  console.log('CQ3-4 poise', JSON.stringify(log));
  console.log('CQ3-4 chips', chips);
  await page.waitForFunction(() => (document.getElementById('b1DungeonBanner')?.textContent ?? '').includes('Poise broken'), null, { timeout: 3_000 });
  await page.screenshot({ path: 'docs/shots/cq3-hammer-poise-956x440.png' });
  expect(staggered).toBe(true);
  expect(chips).toContain('Poise ●●●○○○');
  await browser.close();
});
