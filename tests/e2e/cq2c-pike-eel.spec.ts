/* CQ2-c — the pike and the eel in the real client (Family, 956x440). The pike lies still / creeps, winds up a strip
   lunge and then swims off; the eel winds up a circle shock around where you stand. One creature at a time.
   Shots: docs/shots/cq2c-pike-956x440.png, docs/shots/cq2c-eel-956x440.png (taken while the telegraph is up). */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };

const put = (page: Page, id: string, r: number) =>
  page.evaluate(
    ([id, r]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      st.familyMode = true;
      st.timeOfDay = 0.45;
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const p = st.player.position;
      const yaw = 0.6;
      tf.command({ type: 'look', yaw, pitch: -0.3 });
      Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: p.x - 60, z: p.z - 60 });
      st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
      const x = p.x + Math.sin(yaw) * r;
      const z = p.z + Math.cos(yaw) * r;
      st.combat.mobs.push({ uid: `cq2c_${id}`, id, x, y: tf.heightAt(x, z), z, yaw: yaw + Math.PI, mode: 'approach', t: 0, bar: 400, barMax: 400, home: { x, z }, target: st.activeId });
    },
    [id, r] as [string, number],
  );

const watch = async (page: Page, id: string, shot: string) => {
  const log: { t: number; d: number; mode: string }[] = [];
  let shapeSeen = '';
  let shotTaken = false;
  const t0 = await page.evaluate(() => (window as any).__tf.state.simTime as number);
  for (let i = 0; i < 300; i++) {
    const s = await page.evaluate((id) => {
      const st = (window as any).__tf.state;
      (document.querySelector('[data-q1="skip"]') as HTMLElement | null)?.click();
      if (st.quests?.scenes) st.quests.scenes.length = 0;
      const m = st.combat.mobs.find((q: any) => q.uid === `cq2c_${id}`);
      const p = st.player.position;
      return { t: st.simTime as number, mode: m?.mode ?? 'gone', d: m ? Math.hypot(m.x - p.x, m.z - p.z) : -1 };
    }, id);
    log.push(s);
    if (s.mode === 'telegraph' && !shotTaken) {
      await page.screenshot({ path: shot });
      shotTaken = true;
    }
    if (s.t - t0 > 14 && shotTaken) break;
    await page.waitForTimeout(80);
  }
  shapeSeen = await page.evaluate(() => JSON.stringify((window as any).__tfB1?.feel ?? {}));
  return { log, shotTaken, shapeSeen };
};

test('CQ2-c: pike ambush lunge then deep water; eel circle shock', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch(VP);
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await tap(cdp, { x: VP.width * 0.5, y: VP.height * 0.3 });

  await put(page, 'touched_pike', 7);
  const pike = await watch(page, 'touched_pike', 'docs/shots/cq2c-pike-956x440.png');
  const tIdx = pike.log.findIndex((r) => r.mode === 'telegraph');
  const after = pike.log.slice(tIdx);
  const closest = Math.min(...after.slice(0, 30).map((r) => r.d));
  const later = Math.max(...after.map((r) => r.d));
  console.log('CQ2-c pike', { telegraphAt: tIdx, dAtTelegraph: pike.log[tIdx]?.d, closest, laterMax: later });
  expect(pike.shotTaken).toBe(true);
  expect(later - closest).toBeGreaterThan(2); // swam off after the lunge

  await put(page, 'touched_eel', 5);
  const eel = await watch(page, 'touched_eel', 'docs/shots/cq2c-eel-956x440.png');
  console.log('CQ2-c eel', { telegraph: eel.log.findIndex((r) => r.mode === 'telegraph'), minD: Math.min(...eel.log.filter((r) => r.d >= 0).map((r) => r.d)) });
  expect(eel.shotTaken).toBe(true);
  await browser.close();
});
