/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W90 MUD-TRACKS in the real client (family world v1): on the dry meadow above the lake beach the hero leaves no
 * print; once it rains the same walk leaves dark mud footprints. HUD hidden, free camera.
 * SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w90-mud-tracks-956x440.png.
 */
test('rain turns the meadow soft: mud footprints only after it rains', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.addStyleTag({ content: '#hud,#ui-root,.toast,[class*="story"],#tf-region-card,#pwaHint{visibility:hidden!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    w.__w90weather = 'clear';
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = w.__w90weather; tf.state.timeOfDay = 0.4; }, 50);
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    tf.state.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const beachR = (a: number) => { for (let r = 20; r < 220; r += 0.25) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + 0.35) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = beachR(a); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const p = st.player.position;
    const R = (beachR(a0) ?? 60) + 22; // on the meadow, well above the beach
    const at = (a: number) => { p.x = L.x + Math.sin(a) * R; p.z = L.z + Math.cos(a) * R; p.y = tf.heightAt(p.x, p.z) + 0.5; };
    const walk = (from: number, steps: number) => new Promise<void>((done) => {
      let k = 0;
      const id = setInterval(() => { at(from + k * 0.004); if (++k >= steps) { clearInterval(id); done(); } }, 100);
    });
    const T = () => w.__tfTracks;
    at(a0);
    await new Promise((res) => setTimeout(res, 500));
    const dryWet = T().wet;
    const m0 = T().mud;
    await walk(a0, 40); // dry: no print
    const dry = T().mud - m0;
    w.__w90weather = 'rain';
    await new Promise((res) => setTimeout(res, 300));
    const m1 = T().mud;
    const a1 = a0 + 40 * 0.004 + 0.05;
    at(a1);
    await new Promise((res) => setTimeout(res, 300));
    await walk(a1, 40); // rain: mud prints
    const rain = T().mud - m1;
    const last = { x: p.x, y: tf.heightAt(p.x, p.z), z: p.z };
    // camera beside the middle of the rain track (radially outward from the lake, up high), looking down at it
    const aM = a1 + 20 * 0.004, mx = L.x + Math.sin(aM) * R, mz = L.z + Math.cos(aM) * R, my = tf.heightAt(mx, mz);
    tf.camAt([mx + Math.sin(aM) * 5, my + 5, mz + Math.cos(aM) * 5], [mx, my, mz]);
    return { dryWet, dry, rain, wet: T().wet, best: Math.round(best) };
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/world-w90-mud-tracks-956x440.png' });
  console.log('W90', JSON.stringify({ ...r, s: await page.evaluate(() => (window as any).__tfTracks) }));
  expect(r.dryWet).toBe(false);
  expect(r.dry).toBe(0);
  expect(r.wet).toBe(true);
  expect(r.rain).toBeGreaterThan(6);
  await browser.close();
});
