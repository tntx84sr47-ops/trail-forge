/* J1 audit #6 (COMBAT): a child plays solo on her own character (S1 "Jacqueline" preset = child kind, NOT the
   Jacqueline companion), Classic world: a provoked wolf next to her never picks her. Real start flow at 956x440 with
   touch: new profile → child preset → creator Save → new world → Play offline.
   Shot: docs/shots/j1-child-safety-956x440.png */
import { test, expect, chromium } from '@playwright/test';
import { APP, SWIFT, centerOf, tap } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function scene(preset: 'jacqueline' | 'dad', shot: string | null) {
  const browser = await chromium.launch({ headless: true, args: SWIFT });
  const context = await browser.newContext({ viewport: { width: 956, height: 440 }, hasTouch: true, isMobile: true });
  await context.addInitScript(() => {
    try {
      localStorage.setItem('tf.locale', 'en');
    } catch {
      /* ignore */
    }
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const press = async (sel: string) => {
    await page.waitForSelector(sel, { state: 'visible', timeout: 90_000 });
    await tap(cdp, await centerOf(page, sel), 80);
    await page.waitForTimeout(300);
  };
  await page.goto(APP + '?title=1&gpu=1&server=ws://127.0.0.1:1/tf-ws', { waitUntil: 'domcontentloaded' });
  await press('#st-new');
  await press(`[data-preset="${preset}"]`);
  await press('#age-ok'); // J1 #10: the age screen comes before the creator
  await press('#cr-save');
  await press('#wd-offline');
  await page.waitForFunction(() => !!(window as any).__tf?.state?.player, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  const who = await page.evaluate(() => {
    const st = (window as any).__tf.state;
    return { char: st.player.id, kid: st.combat?.kid ?? null, profile: st.parental.profile };
  });
  console.log('J1 #6 solo player:', preset, who);
  expect(who.char).not.toBe('jacqueline'); // their own character, not the companion
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  // Classic (not Family, no Hardcore unlock); three provoked wolves 4–6 m ahead
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = false;
    st.parental.hardcoreUnlocked = false;
    st.timeOfDay = 0.5;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    if (st.story) st.story.card = null;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait', x: st.player.position.x - 40, z: st.player.position.z - 40 });
    st.pet.task = 'idle';
    st.combat.mobs.length = 0;
    const p = st.player.position;
    for (let i = 0; i < 3; i++) {
      const z = p.z + 4 + i;
      st.combat.mobs.push({ uid: `qa_w${i}`, id: 'touched_wolf', x: p.x + i - 1, y: tf.heightAt(p.x + i - 1, z), z, yaw: Math.PI, mode: 'idle', t: 0, bar: 28, barMax: 40, home: { x: p.x + i - 1, z } });
    }
    tf.command({ type: 'look', yaw: 0, pitch: 0.2 });
  });
  let picked = 0;
  for (let k = 0; k < 16; k++) {
    await page.waitForTimeout(500);
    picked += await page.evaluate(() => {
      const st = (window as any).__tf.state;
      return st.combat.mobs.filter((m: any) => m.target === st.activeId || m.mode === 'telegraph').length;
    });
    if (k === 6 && shot) await page.screenshot({ path: shot });
  }
  const left = await page.evaluate(() => (window as any).__tf.state.combat.mobs.length);
  console.log('J1 #6 wolves near', preset, 'for 8 s: picked/wind-ups', picked, '| wolves still there', left);
  await browser.close();
  return { who, picked, left };
}

test('J1 #6: a solo child on her own character is never a wolf target in Classic (an adult in the same scene is)', async () => {
  test.setTimeout(300_000);
  const kid = await scene('jacqueline', 'docs/shots/j1-child-safety-956x440.png');
  expect(kid.who.kid).toBe(1); // the client applied the device profile kind
  expect(kid.left).toBeGreaterThan(0);
  expect(kid.picked).toBe(0);
  const dad = await scene('dad', null);
  expect(dad.who.kid).toBeNull();
  expect(dad.picked).toBeGreaterThan(0); // the same wolves do go for an adult: the test is not trivially quiet
});
