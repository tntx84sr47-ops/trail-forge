/* CQ4-7 — a boss rematch in the real client (956x440, solo Hardcore, adult): Tinnik's second meeting brings its twist
   («Rematch: … — …» on the banner when he comes near), and the finish — real taps on Strike — shows the time against the
   arena record. The bar is lowered in the page so the finish takes a few taps. Shots docs/shots/cq4-rematch-*.png */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';
import { launchQuiet } from './helpers/quiet-hints'; // ==== LIVEOPS ==== E2E-SWEEP-REST: one-time tips took the banner this spec reads

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const T = { x: 255, z: -195 };
const bannerText = (page: Page) => page.evaluate(() => {
  const el = document.getElementById('b1DungeonBanner');
  return el && el.style.opacity !== '0' ? el.textContent ?? '' : '';
});

test('CQ4-7: rematch twist line and the finish time vs the arena record @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launchQuiet(VP); // ==== LIVEOPS ====
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(([x, z]) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.parental.profile = 'adult';
    st.familyMode = false;
    st.parental.hardcoreUnlocked = true;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.combat.mobs.length = 0;
    // one earlier finish in 3:05: this is the rematch (twist), the record to beat is 3:05
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9, best: 185 };
    const p = st.player.position;
    p.x = x - 12;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.3 });
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  const tw = await page.evaluate(() => (window as any).__tf.state.combat.bosses.find((b: any) => b.id === 'boss_tinnik').tw);
  expect(['swift', 'restless', 'stubborn']).toContain(tw);
  await page.waitForFunction(() => /Rematch:/.test(document.getElementById('b1DungeonBanner')?.textContent ?? ''), null, { timeout: 20_000, polling: 50 });
  await page.screenshot({ path: 'docs/shots/cq4-rematch-twist-956x440.png' });
  console.log('CQ4-7 twist', tw, '|', await bannerText(page));

  // finish: bar 1, held still, one real tap on Strike (as b1-boss-pile)
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
    Object.assign(b, { bar: 1, mode: 'recover', t: -60, cur: null });
    const p = tf.state.player.position;
    p.x = b.x - 2.5; p.z = b.z; p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.15 });
  });
  await page.waitForFunction(() => !(document.getElementById('b1Strike') as HTMLButtonElement).hidden, null, { timeout: 10_000 });
  await tap(cdp, await centerOf(page, '#b1Strike'));
  await page.waitForFunction(() => (window as any).__tf.state.combat.arenas.boss_tinnik.wins === 2, null, { timeout: 15_000 });
  await page.waitForFunction(() => /new best|Time /.test(document.getElementById('b1DungeonBanner')?.textContent ?? ''), null, { timeout: 60_000, polling: 50 });
  await page.screenshot({ path: 'docs/shots/cq4-rematch-time-956x440.png' });
  const line = await bannerText(page);
  console.log('CQ4-7 time', line, JSON.stringify(await page.evaluate(() => (window as any).__tf.state.combat.arenas.boss_tinnik)));
  expect(line).toMatch(/new best! \(was 3:05\)/); // a few taps beat 3:05
  await browser.close();
});
