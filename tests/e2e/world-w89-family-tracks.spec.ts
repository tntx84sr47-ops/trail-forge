/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W89 FAMILY-TRACKS in the real client (family world v1): another family member in the room (a member slice, here
 * injected: the test has no second client) walks the lake beach while the hero stands still — the member leaves the
 * footprints. HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w89-family-tracks-956x440.png.
 */
test('another family member leaves footprints on the beach', async () => {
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
    // the second member: a copy of the hero's player block under another id (renderer-only data; not in `players`)
    st.slices = st.slices ?? {};
    st.slices.w89 = { player: JSON.parse(JSON.stringify(st.player)), input: { moveX: 0, moveZ: 0, wantJump: false, walkDriven: false } };
    const hero = st.player.position;
    const p = st.slices.w89.player.position;
    const at = (a: number, extra: number) => { const r = (beachR(a) ?? 60) + extra; p.x = L.x + Math.sin(a) * r; p.z = L.z + Math.cos(a) * r; p.y = tf.heightAt(p.x, p.z) + 0.5; };
    const walk = (extra: number, steps: number) => new Promise<void>((done) => {
      let k = 0;
      const id = setInterval(() => { at(a0 + k * 0.004, extra); if (++k >= steps) { clearInterval(id); done(); } }, 100);
    });
    at(a0, 0.6);
    // the hero waits 12 m up the beach, out of the way
    { const r = (beachR(a0) ?? 60) + 12; hero.x = L.x + Math.sin(a0) * r; hero.z = L.z + Math.cos(a0) * r; hero.y = tf.heightAt(hero.x, hero.z) + 0.5; }
    await new Promise((res) => setTimeout(res, 500));
    const t0 = (window as any).__tfTracks.shore;
    await walk(0.6, 45); // along the sand, 0.6 m above the water line
    const beach = (window as any).__tfTracks.shore - t0;
    const heroAt = { x: hero.x, z: hero.z };
    // camera: from the water side, low, looking along the beach at the prints
    const rb = beachR(a0 + 0.09) ?? 60, cx = L.x + Math.sin(a0 + 0.09) * (rb - 7), cz = L.z + Math.cos(a0 + 0.09) * (rb - 7);
    const mx = L.x + Math.sin(a0 + 0.08) * (rb + 0.6), mz = L.z + Math.cos(a0 + 0.08) * (rb + 0.6);
    const last = { x: p.x, y: tf.heightAt(p.x, p.z), z: p.z }; // the member stands at the end of the track
    void cx; void cz;
    tf.camAt([last.x + 3.5, last.y + 4, last.z + 3.5], [last.x, last.y, last.z]);
    return { beach, best: Math.round(best), heroAt };
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/world-w89-family-tracks-956x440.png' });
  console.log('W89', JSON.stringify(r));
  expect(r.beach).toBeGreaterThan(6);
  await browser.close();
});
