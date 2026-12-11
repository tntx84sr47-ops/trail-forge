import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** ChatGPT's idle/talk performance layer runs on the hero and the companions' Poser rigs; ?perf=0 switches it off. */
for (const [name, q] of [['on', '?jac=0'], ['off', '?jac=0&perf=0']] as const) {
  test(`persona layer ${name}`, async () => {
    test.setTimeout(120_000);
    const { browser, page } = await launch({ width: 956, height: 440 }, q);
    const errs: string[] = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.evaluate(() => document.getElementById('tutSkip')?.click());
    if (name === 'on') await page.evaluate(() => { const tf = (window as any).__tf; const v = tf.state.villages[0]; const p = tf.state.player.position; p.x = v.center.x; p.z = v.center.z; p.y = tf.game.heightAt(v.center.x, v.center.z) + 1; });
    await page.waitForTimeout(4500);
    if (name === 'on') { await page.evaluate(() => (window as any).__tfWho.set('hero')); await page.waitForTimeout(800); }
    const st = await page.evaluate(() => (window as any).__tfPersona);
    console.log(name, JSON.stringify(st));
    // the Poser layer is on the adult hero (villagers get theirs from npc-visual-live; software GL: Adam/Jacqueline are compact rigs without it)
    if (name === 'on') { expect(st.rigs).toBeGreaterThanOrEqual(1); expect(st.frames).toBeGreaterThan(5); expect(st.speaking).toBeGreaterThan(0); /* the rig whose key is the on-screen speaker is flagged as speaking */ } else expect(st.rigs).toBe(0);
    expect(errs).toEqual([]);
    await browser.close();
  });
}
