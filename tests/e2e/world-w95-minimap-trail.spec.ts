/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W95 MINIMAP-TRAIL (S-0606372) in the real client (family world v1): the hero walks ~130 m along the lake beach;
 * the footprints there show on the round HUD minimap as a faint cream dotted trail behind the hero's arrow.
 * SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w95-minimap-trail-956x440.png.
 */
test('the family\'s beach footprints show on the minimap as a faint trail', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const before = await page.evaluate(() => Number(document.getElementById('minimap')?.dataset.trail ?? '0'));
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.4; }, 50);
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const beachR = (a: number) => { for (let r = 20; r < 220; r += 0.25) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + 0.35) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = beachR(a); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const p = st.player.position;
    const at = (a: number) => { const r = (beachR(a) ?? 60) + 0.6; p.x = L.x + Math.sin(a) * r; p.z = L.z + Math.cos(a) * r; p.y = tf.heightAt(p.x, p.z) + 0.5; st.player.yaw = Math.atan2(Math.cos(a), -Math.sin(a)); };
    at(a0);
    await new Promise((res) => setTimeout(res, 500));
    let k = 0;
    await new Promise<void>((done) => { const id = setInterval(() => { at(a0 + k * 0.004); if (++k >= 220) { clearInterval(id); done(); } }, 100); });
    return { shore: (window as any).__tfTracks.shore, best: Math.round(best) };
  });
  await page.waitForTimeout(1500);
  const n = await page.evaluate(() => Number(document.getElementById('minimap')?.dataset.trail ?? '0'));
  await page.screenshot({ path: 'docs/shots/world-w95-minimap-trail-956x440.png' });
  const box = await page.locator('#minimap').boundingBox();
  console.log('W95', JSON.stringify({ ...r, before, n, box }));
  expect(before).toBe(0);
  expect(r.shore).toBeGreaterThan(30);
  expect(n).toBeGreaterThan(5);
  await browser.close();
});
