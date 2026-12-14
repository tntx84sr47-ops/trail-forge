/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W88 SHORE-TRACKS in the real client (family world v1): walking along the lake beach the hero leaves footprints in
 * the sand (dry ground right beside the water); walking inland on the meadow leaves none. HUD hidden, free camera.
 * SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w88-shore-tracks-956x440.png.
 */
test('footprints on the lake beach, none on the meadow', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.addStyleTag({ content: '#hud,#ui-root,.toast,[class*="story"],#tf-region-card,#pwaHint{visibility:hidden!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.4; }, 100);
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    tf.state.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    // the beach radius on a bearing: first point outward from the lake centre that is 0.35 m above the water
    const beachR = (a: number) => { for (let r = 20; r < 220; r += 0.25) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + 0.35) return r; } return null; };
    // pick the bearing whose beach is closest to camp (where the family walks)
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = beachR(a); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const p = st.player.position;
    const at = (a: number, extra: number) => { const r = (beachR(a) ?? 60) + extra; p.x = L.x + Math.sin(a) * r; p.z = L.z + Math.cos(a) * r; p.y = tf.heightAt(p.x, p.z) + 0.5; };
    const walk = (extra: number, steps: number) => new Promise<void>((done) => {
      let k = 0;
      const id = setInterval(() => { at(a0 + k * 0.004, extra); if (++k >= steps) { clearInterval(id); done(); } }, 100);
    });
    at(a0, 0.6);
    await new Promise((res) => setTimeout(res, 500));
    const t0 = (window as any).__tfTracks.shore;
    await walk(0.6, 45); // along the sand, 0.6 m above the water line
    const beach = (window as any).__tfTracks.shore - t0;
    // camera: from the water side, low, looking along the beach at the prints
    const rb = beachR(a0 + 0.09) ?? 60, cx = L.x + Math.sin(a0 + 0.09) * (rb - 7), cz = L.z + Math.cos(a0 + 0.09) * (rb - 7);
    const mx = L.x + Math.sin(a0 + 0.08) * (rb + 0.6), mz = L.z + Math.cos(a0 + 0.08) * (rb + 0.6);
    const last = { x: p.x, y: tf.heightAt(p.x, p.z), z: p.z }; // the hero stands at the end of the track
    void cx; void cz;
    tf.camAt([last.x + 3.5, last.y + 4, last.z + 3.5], [last.x, last.y, last.z]);
    return { beach, best: Math.round(best) };
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/world-w88-shore-tracks-956x440.png' });
  // inland: 25 m up from the beach, no new shore prints
  const inland = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state, L = st.lake, p = st.player.position;
    const a = Math.atan2(p.x - L.x, p.z - L.z), r0 = Math.hypot(p.x - L.x, p.z - L.z) + 25;
    const t0 = (window as any).__tfTracks.shore;
    for (let k = 0; k < 40; k++) {
      p.x = L.x + Math.sin(a + k * 0.004) * r0; p.z = L.z + Math.cos(a + k * 0.004) * r0; p.y = tf.heightAt(p.x, p.z) + 0.5;
      await new Promise((res) => setTimeout(res, 100));
    }
    return (window as any).__tfTracks.shore - t0;
  });
  console.log('W88', JSON.stringify({ ...r, inland, s: await page.evaluate(() => ({ ...(window as any).__tfTracks, hero: (window as any).__tf.state.player.position, cam: (window as any).__tf.camAt ? 1 : 0, wl: (window as any).__tf.game.waterLevel })) }));
  expect(r.beach).toBeGreaterThan(6);
  expect(inland).toBe(0);
  await browser.close();
});
