/* CQ2-e — Captain Soot in the real client (Family, 956x440): a grounded person with a sabre and a weighted net he
   throws from phase 1 (a circle where you stand, up to 7 m). Nothing from the Murk.
   Shot: docs/shots/cq2e-captain-net-956x440.png (taken while the net telegraph is up).
   CQ2-e2: the landed net leaves a net patch on the ground — docs/shots/cq2e-captain-net-tangle-956x440.png. */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';
import { launchQuiet } from './helpers/quiet-hints'; // ==== LIVEOPS ==== E2E-SWEEP-REST: one-time tips took the banner this spec reads

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

test('CQ2-e: Captain Soot throws a net (and swings the sabre); no Murk attack', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launchQuiet(VP); // ==== LIVEOPS ====
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    const p = st.player.position;
    const yaw = 0.6;
    tf.command({ type: 'look', yaw, pitch: -0.25 });
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
    st.combat.mobs = [];
    st.combat.bosses = [];
    const x = p.x + Math.sin(yaw) * 7;
    const z = p.z + Math.cos(yaw) * 7;
    st.combat.seq = (st.combat.seq ?? 0) + 1;
    st.combat.bosses.push({ uid: `b${st.combat.seq}`, id: 'boss_captain_soot', x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'idle', t: 0, bar: 700, barMax: 700, phase: 1, next: 0, cur: null, home: { x, z }, hits: 0 });
  });
  const seen: string[] = [];
  let shot = false;
  for (let i = 0; i < 250 && !shot; i++) {
    const s = await page.evaluate(() => {
      const st = (window as any).__tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const b = st.combat.bosses.find((q: any) => q.id === 'boss_captain_soot');
      return { mode: b?.mode ?? 'gone', cur: b?.cur ?? null };
    });
    if (s.mode === 'telegraph' && s.cur && !seen.includes(s.cur)) seen.push(s.cur);
    if (s.mode === 'telegraph' && s.cur === 'net_cast') {
      await page.screenshot({ path: 'docs/shots/cq2e-captain-net-956x440.png' });
      shot = true;
    }
    await page.waitForTimeout(100);
  }
  console.log('CQ2-e captain attacks seen', seen);
  expect(shot).toBe(true);
  expect(seen).not.toContain('command');
  // CQ2-e2: when the net lands it leaves a net patch (2.5 s) that halves walking speed
  await page.waitForFunction(() => ((window as any).__tf.state.combat.webs ?? []).some((w: any) => w.kind === 'net'), null, { timeout: 15_000 });
  await page.waitForTimeout(250);
  await page.screenshot({ path: 'docs/shots/cq2e-captain-net-tangle-956x440.png' });
  const net = await page.evaluate(() => ((window as any).__tf.state.combat.webs ?? []).filter((w: any) => w.kind === 'net').map((w: any) => ({ x: w.x, z: w.z, t: w.t })));
  console.log('CQ2-e2 net patch', net);
  expect(net.length).toBeGreaterThan(0);
  // standing in it: the banner says so (it waits while another banner line is up)
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    const w = (st.combat.webs ?? []).find((q: any) => q.kind === 'net');
    if (w) w.t = 8; // keep it down while the banner frees up
    const p = st.player.position;
    p.x = w.x;
    p.z = w.z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
  });
  await page.waitForFunction(() => (document.getElementById('b1DungeonBanner')?.textContent ?? '').includes('Tangled in a net'), null, { timeout: 10_000 });
  console.log('CQ2-e2 tangle cue', await page.evaluate(() => (window as any).__tfB1.cues.last));
  await page.screenshot({ path: 'docs/shots/cq2e2-tangle-cue-956x440.png' });
  await browser.close();
});
