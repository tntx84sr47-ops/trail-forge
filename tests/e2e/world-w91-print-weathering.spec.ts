/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W91 PRINT-WEATHERING in the real client (family world v1): the hero walks the lake beach twice — once right at the
 * water line (swash zone), once higher up the sand. Seconds later the waves have washed the low track out while the upper
 * track stays. HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w91-print-weathering-956x440.png.
 */
test('waves wash the water-line prints out; the upper beach keeps its track', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.addStyleTag({ content: '#hud,#ui-root,.toast,[class*="story"],#tf-region-card,#pwaHint{visibility:hidden!important}' });
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const w = window as any;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.4; }, 50);
    const st = tf.state, L = st.lake, wl = tf.game.waterLevel;
    tf.state.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    // radius on a bearing where the ground first rises `above` metres over the water
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 220; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const p = st.player.position;
    const T = () => w.__tfTracks;
    const walk = (above: number, steps: number) => new Promise<void>((done) => {
      let k = 0;
      const id = setInterval(() => {
        const a = a0 + k * 0.004, r = edgeR(a, above) ?? 60;
        p.x = L.x + Math.sin(a) * r; p.z = L.z + Math.cos(a) * r; p.y = tf.heightAt(p.x, p.z) + 0.5;
        if (++k >= steps) { clearInterval(id); done(); }
      }, 100);
    });
    const go = async (above: number) => {
      const a = a0, r = edgeR(a, above) ?? 60;
      p.x = L.x + Math.sin(a) * r; p.z = L.z + Math.cos(a) * r; p.y = tf.heightAt(p.x, p.z) + 0.5;
      await new Promise((res) => setTimeout(res, 300));
      const s0 = T().shore;
      await walk(above, 40);
      return T().shore - s0;
    };
    const upper = await go(0.75); // high on the sand
    const low = await go(0.12); // right at the water line
    const washing = T().washing;
    const printsAfterWalks = T().prints;
    // camera over the water, low, looking up the beach at both tracks
    const aM = a0 + 0.08, rM = edgeR(aM, 0.35) ?? 60;
    const mx = L.x + Math.sin(aM) * rM, mz = L.z + Math.cos(aM) * rM, my = tf.heightAt(mx, mz);
    tf.camAt([mx - Math.sin(aM) * 4.5, wl + 4.2, mz - Math.cos(aM) * 4.5], [mx + Math.sin(aM) * 1.5, my, mz + Math.cos(aM) * 1.5]);
    return { upper, low, washing, printsAfterWalks, best: Math.round(best) };
  });
  // game time (dt is capped at 0.05 s a frame, so slow SwiftShader frames run game time slower than the wall clock)
  const until = (sec: number) => page.waitForFunction((s) => (window as any).__tfTracks.clock >= s, sec, { timeout: 90_000, polling: 200 });
  const c0 = await page.evaluate(() => (window as any).__tfTracks.clock);
  await until(c0 + 1.2); // the low track half washed (older prints already faint), the upper one fresh
  await page.screenshot({ path: 'docs/shots/world-w91-print-weathering-956x440.png' });
  await until(c0 + 12);
  const after = await page.evaluate(() => ({ ...(window as any).__tfTracks }));
  console.log('W91', JSON.stringify({ ...r, after }));
  expect(r.upper).toBeGreaterThan(6);
  expect(r.washing).toBeGreaterThan(6);
  expect(after.washing).toBe(0);
  expect(after.prints).toBeGreaterThanOrEqual(r.upper);
  expect(after.prints).toBeLessThan(r.printsAfterWalks);
  await browser.close();
});
