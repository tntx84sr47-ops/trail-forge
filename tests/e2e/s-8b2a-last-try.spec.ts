/* S-8b2a252 — Family, real client 956x440: calming Tinnik at his arena shows the time against the child's own last
   try on this device — "Time 3:20 — 6:39 faster than last time! · best 0:01" — and remembers the new last time.
   (The arena best is set to 0:01 so the line is not a record; the last try is set in localStorage.)
   Shot: docs/shots/last-try-956x440.png */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const T = { x: 255, z: -195 };

test('S-8b2a252: the finish time is compared with the last try', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.evaluate(([x, z]) => {
    document.getElementById('tutSkip')?.click();
    localStorage.setItem('tf.b1.lastTry', JSON.stringify({ boss_tinnik: 599 }));
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.combat.mobs.length = 0;
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9, best: 1 };
    const p = st.player.position;
    p.x = x - 12; p.z = z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  await page.evaluate(() => {
    const b = (window as any).__tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    const c = (window as any).__tf.state.combat;
    c.arenas.boss_tinnik.t0 = (c.clock ?? 0) - 200; // the fight "started" 3:20 ago (headless frames run slow)
    Object.assign(b, { bar: 0, mode: 'calmed', t: 0, cur: null }); // calmed (the rules notice it and send the time)
  });
  await page.waitForFunction(() => (window as any).__tf.state.combat.arenas.boss_tinnik.wins === 2, null, { timeout: 15_000 });
  await page.waitForFunction(() => /faster than last time|быстрее, чем в прошлый раз/.test(document.getElementById('b1DungeonBanner')?.textContent ?? ''), null, { timeout: 120_000, polling: 50 });
  const line = await page.locator('#b1DungeonBanner').textContent();
  console.log('S-8b2a', line);
  expect(line).toMatch(/^Time \d:\d\d — \d+:\d\d faster than last time! · best 0:01$|^Время .* быстрее, чем в прошлый раз! · рекорд 0:01$/);
  await page.screenshot({ path: 'docs/shots/last-try-956x440.png' });
  const last = await page.evaluate(() => JSON.parse(localStorage.getItem('tf.b1.lastTry') ?? '{}').boss_tinnik);
  expect(last).toBeLessThan(599);
  await browser.close();
});
