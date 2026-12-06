/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD (owner request via LEAD): crocodiles sun on the real bank, right at the water, in v1 and v2. A scared croc slips
 * into the water within a couple of seconds, and a ripple ring grows where it went in. 956x440 emulated touch (not an
 * iPhone). Shots: docs/shots/world-croc-shore-{bank,dive}-956x440.png (v1).
 */
for (const v of [1, 2]) {
  test(`v${v}: a croc lies at the water and dives in when scared`, async () => {
    test.setTimeout(240_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, `?world=${v}`);
    const c = await page.evaluate(() => {
      const tf = (window as any).__tf;
      document.getElementById('tutSkip')?.click();
      if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
      if (tf.state.story) tf.state.story.card = null;
      tf.state.timeOfDay = 0.45;
      tf.state.weather = 'clear';
      const L = tf.state.lake;
      const crocs = tf.state.animals.filter((a: any) => a.kind === 'crocodile' || a.kind === 'alligator');
      const wl = (window as any).__tfCrocRipples.waterY;
      return crocs.map((a: any) => ({ id: a.id, up: tf.heightAt(a.x, a.z) - wl, r: Math.hypot(a.x - L.x, a.z - L.z) }));
    });
    console.log(`v${v} crocs`, JSON.stringify(c));
    expect(c.length).toBeGreaterThan(0);
    for (const a of c) expect(a.up, `${a.id} at most ~1.5 m above the water`).toBeLessThan(1.5);
    await page.evaluate(async (id: string) => {
      const s = document.createElement('style');
      s.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
      document.head.appendChild(s);
      const tf = (window as any).__tf;
      const L = tf.state.lake;
      const a = tf.state.animals.find((x: any) => x.id === id);
      const out = Math.atan2(a.z - L.z, a.x - L.x);
      const p = tf.state.player.position;
      // stand up the bank, a little to the side, looking past the croc out over the water
      const side = out + 0.6;
      p.x = a.x + Math.cos(side) * 7; p.z = a.z + Math.sin(side) * 7; p.y = tf.heightAt(p.x, p.z) + 1;
      for (const h of tf.state.horses) { h.follow = 'stay'; h.x = p.x + 200; h.z = p.z + 200; }
      for (let k = 0; k < 20; k++) {
        // the companion waits well behind the hero, out of the frame
        const jac = tf.state.companions?.jacqueline;
        if (jac && typeof jac.x === 'number') { jac.x = p.x - (a.x - p.x) * 3; jac.z = p.z - (a.z - p.z) * 3; }
        const yaw = Math.atan2(a.x - p.x, a.z - p.z) - 0.32; // the hero to one side of the croc, not over it
        tf.command({ type: 'look', yaw, pitch: -0.18 });
        tf.state.player.yaw = yaw;
        await new Promise((res) => setTimeout(res, 100));
      }
    }, c[0].id);
    if (v === 1) await page.screenshot({ path: 'docs/shots/world-croc-shore-bank-956x440.png' });
    const dive = await page.evaluate(async (id: string) => {
      const tf = (window as any).__tf;
      const a = tf.state.animals.find((x: any) => x.id === id);
      a.fear = 1;
      let t = 0;
      while (a.anim !== 'swim' && t < 6) { tf.tick(0.1); t += 0.1; await new Promise((res) => setTimeout(res, 30)); }
      for (let k = 0; k < 8; k++) await new Promise((res) => setTimeout(res, 100));
      return { t, anim: a.anim, rings: (window as any).__tfCrocRipples?.rings ?? 0 };
    }, c[0].id);
    console.log(`v${v} dive`, JSON.stringify(dive));
    expect(dive.anim).toBe('swim');
    expect(dive.t, 'in the water within ~3 s of game time').toBeLessThan(3);
    expect(dive.rings, 'a ripple ring where it went in').toBeGreaterThan(0);
    if (v === 1) await page.screenshot({ path: 'docs/shots/world-croc-shore-dive-956x440.png' });
    await browser.close();
  });
}
