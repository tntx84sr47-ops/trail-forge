/* CQ4-6 — fight accessibility in the real client (956x440, Family): Tinnik winds up a telegraph; the same frame before and
   after the player turns on «contrast» with a real tap in the parental/accessibility panel. With it on, the overlay
   (black + white outline, hatching, white time front) is drawn on top of the base decal; off, nothing extra is drawn.
   The sim is stepped by __tf.tick (SwiftShader runs at 0.02–0.1× game time, K7-F1). Shots: docs/shots/cq4-tele-aid-*.png */
import { test, expect, type Page } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const VP = { width: 956, height: 440 };
const T = { x: 255, z: -195 }; // Tinnik's arena

async function windUp(page: Page) {
  // hero 7 m from Tinnik on the camera side; step the sim until a telegraph is half way
  for (let k = 0; k < 40; k++) {
    const ok = await page.evaluate(() => {
      const tf = (window as any).__tf;
      for (let i = 0; i < 20; i++) {
        const b = tf.state.combat.bosses.find((x: any) => x.id === 'boss_tinnik');
        if (!b) return false;
        if (b.mode === 'telegraph' && b.t > 0.5) return true;
        const p = tf.state.player.position;
        if (Math.hypot(p.x - b.x, p.z - b.z) > 8) {
          p.x = b.x - 7;
          p.z = b.z + 1.5;
          p.y = tf.heightAt(p.x, p.z) + 0.1;
        }
        tf.tick(0.05);
      }
      return false;
    });
    if (ok) return;
  }
  throw new Error('no telegraph');
}
const aidShown = (page: Page) =>
  page.evaluate(() => {
    let mesh: any = null;
    (window as any).__tfB1.layers().forEach((l: any) => { if (l.name === 'b1-tele-aid' && l.visible) mesh = l; });
    return !!mesh;
  });

test('CQ4-6: contrast switch draws the colour-free telegraph overlay @956x440', async () => {
  test.setTimeout(240_000);
  const { browser, page, cdp } = await launch(VP);
  await page.addStyleTag({ content: '#q1-scene,.q1-scene,#tf-horse-aa,.toast-item{display:none!important}' });
  await page.evaluate(([x, z]) => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.5;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'wait' });
    st.combat.mobs.length = 0;
    localStorage.setItem('tf.b1.firstFightAid', '1'); // S-a9f217c: a returning player (the first fight is bold by default)
    (st.combat.arenas ??= {}).boss_tinnik = { wins: 1, doneAt: -1e9 };
    const p = st.player.position;
    p.x = x - 12;
    p.z = z;
    p.y = tf.heightAt(p.x, p.z) + 0.1;
    tf.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.7 });
  }, [T.x, T.z]);
  await page.waitForFunction(() => ((window as any).__tf.state.combat?.bosses ?? []).some((b: any) => b.id === 'boss_tinnik'), null, { timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).__tf.state.a11y.contrast)).toBe(false);

  await windUp(page);
  await page.waitForTimeout(400);
  expect(await aidShown(page)).toBe(false);
  await page.screenshot({ path: 'docs/shots/cq4-tele-aid-off-956x440.png' });

  // the player turns on «contrast» with a real tap (Settings → parental / accessibility)
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'parental' }));
  await page.waitForSelector('#a-contrast', { state: 'attached', timeout: 15_000 });
  await page.evaluate(() => { document.querySelectorAll('details.pr-sec').forEach((d) => ((d as HTMLDetailsElement).open = true));  });
  await page.waitForSelector('#a-contrast', { state: 'visible', timeout: 15_000 });
  await page.evaluate(() => document.getElementById('a-contrast')?.scrollIntoView({ block: 'center' }));
  await tap(cdp, await centerOf(page, '#a-contrast'));
  await page.waitForFunction(() => (window as any).__tf.state.a11y.contrast === true, null, { timeout: 10_000 });
  await tap(cdp, await centerOf(page, '#panel .pn-x'));
  await page.waitForFunction(() => (document.getElementById('panel') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(300);

  await windUp(page);
  await page.waitForTimeout(400);
  expect(await aidShown(page)).toBe(true);
  await page.screenshot({ path: 'docs/shots/cq4-tele-aid-on-956x440.png' });
  const calls = await page.evaluate(() => (window as any).__tf.sceneInfo().drawCalls as number);
  console.log('CQ4-6 draw calls with the overlay', calls);
  await browser.close();
});
