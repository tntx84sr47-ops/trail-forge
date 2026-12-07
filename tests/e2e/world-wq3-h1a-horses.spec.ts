/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD WQ3 H1a in the real game: every horse is a unique animal (shared/world/horse-life.ts). The owned starter horse
 * and a wild horse stand side by side near camp. Each is drawn with its own coat, marking and size, and only the owned
 * one carries tack. 956x440 emulated touch (not an iPhone). Shot: docs/shots/world-wq3-h1a-horses-956x440.png.
 */
test('horses near camp each look like their own identity; wild ones carry no tack', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  const pair = await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.quests?.scenes) tf.state.quests.scenes.length = 0;
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    for (let k = 0; k < 20; k++) tf.tick(0.1);
    const ids = tf.state.horseLife?.ids ?? {};
    const own = tf.state.horses.find((h: any) => h.tamed);
    const wild = tf.state.horses.filter((h: any) => !h.tamed);
    const w = wild.find((h: any) => ids[h.id]?.coat !== ids[own.id]?.coat) ?? wild[0];
    return { own: own.id, wild: w.id, a: ids[own.id], b: ids[w.id] };
  });
  console.log('H1a pair', JSON.stringify(pair));
  expect(pair.a, 'the starter horse has an identity').toBeTruthy();
  expect(pair.b, 'the wild horse has an identity').toBeTruthy();
  expect(pair.a.owner, 'the starter horse is owned').toBeTruthy();
  expect(pair.b.owner, 'the wild horse is not').toBeNull();
  await page.evaluate(async (pr: any) => {
    const st = document.createElement('style');
    st.textContent = '#hud, #panel, .tf-toast, #toasts, .story-card, #storyCard, .horse-bar, #tf-horse, #tf-horse-aa, .tf-qa-btn, #tfQaBtn { visibility: hidden !important; }';
    document.head.appendChild(st);
    const tf = (window as any).__tf;
    const p = tf.state.player.position;
    // a flat, open spot: try a ring round the camp for the one with the least slope
    let best: any = null;
    const busy = (x: number, z: number) =>
      tf.state.resources.some((r: any) => r.hp > 0 && r.x > x - 6 && r.x < x + 6 && r.z > z - 6 && r.z < z + 11) ||
      (tf.state.builds ?? []).some((b: any) => Math.abs(b.x - x) < 8 && b.z > z - 8 && b.z < z + 14);
    for (let k = 0; k < 48; k++) {
      const a = (k / 16) * Math.PI * 2;
      const d = 18 + Math.floor(k / 16) * 14;
      const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      const s = Math.abs(tf.heightAt(x + 4, z) - tf.heightAt(x - 4, z)) + Math.abs(tf.heightAt(x, z + 9) - tf.heightAt(x, z)) + (busy(x, z) ? 100 : 0);
      if (!best || s < best.s) best = { x, z, s };
    }
    p.x = best.x; p.z = best.z; p.y = tf.heightAt(p.x, p.z) + 1;
    for (let k = 0; k < 25; k++) {
      for (const h of tf.state.horses) {
        h.follow = 'stay';
        const i = h.id === pr.own ? -1 : h.id === pr.wild ? 1 : 0;
        h.x = i ? p.x + i * 2.1 : p.x + 80;
        h.z = i ? p.z + 6.5 : p.z + 80;
        h.y = tf.heightAt(h.x, h.z);
        h.yaw = Math.PI / 2 + (i < 0 ? 0.25 : -0.25);
      }
      tf.command({ type: 'look', yaw: 0, pitch: -0.12 });
      tf.state.player.yaw = 0;
      tf.state.timeOfDay = 0.45;
      await new Promise((res) => setTimeout(res, 100));
    }
  }, pair);
  const shown = await page.evaluate(() => (window as any).__tfHorseCoat?.shown ?? {});
  console.log('H1a painted', JSON.stringify(shown));
  // since H3a the paint key ends with the growth factor (foals small, 1 = grown); identity + tack are the part checked here
  const head = (k: string | undefined) => (k ?? '').split('|').slice(0, 5).join('|');
  expect(head(shown[pair.own]), 'the starter horse is painted from its identity').toBe(`${pair.a.coat}|${pair.a.marking}|${pair.a.height}|${pair.a.build}|1`);
  expect(head(shown[pair.wild]), 'the wild horse is painted from its identity, without tack').toBe(`${pair.b.coat}|${pair.b.marking}|${pair.b.height}|${pair.b.build}|0`);
  await page.screenshot({ path: 'docs/shots/world-wq3-h1a-horses-956x440.png' });
  await browser.close();
});
