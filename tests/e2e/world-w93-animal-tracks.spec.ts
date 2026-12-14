/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W93 ANIMAL-TRACKS in the real client (family world v1): a deer and a wolf walk along the lake beach and leave
 * their own trails in the sand (small cloven slots, paw prints); the hero is far up the meadow. HUD hidden, free camera.
 * SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w93-animal-tracks-956x440.png.
 */
test('a deer and a wolf leave their own trails in the beach sand', async () => {
  test.setTimeout(240_000);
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
    const edgeR = (a: number, above: number) => { for (let r = 20; r < 220; r += 0.1) { const y = tf.heightAt(L.x + Math.sin(a) * r, L.z + Math.cos(a) * r); if (y > wl + above) return r; } return null; };
    let a0 = 0, best = 1e9;
    for (let a = 0; a < Math.PI * 2; a += 0.05) { const r = edgeR(a, 0.35); if (!r) continue; const d = Math.hypot(L.x + Math.sin(a) * r - st.camp.x, L.z + Math.cos(a) * r - st.camp.z); if (d < best) { best = d; a0 = a; } }
    const T = () => w.__tfTracks;
    // the hero waits up the meadow (no footprints in the shot); the animals walk along the sand
    const p = st.player.position, rh = (edgeR(a0, 0.35) ?? 60) + 25;
    p.x = L.x + Math.sin(a0) * rh; p.z = L.z + Math.cos(a0) * rh; p.y = tf.heightAt(p.x, p.z) + 0.5;
    const mk = (id: string, kind: string) => { const a = { id, kind, x: 0, y: 0, z: 0, yaw: 0, anim: 'walk', fear: 0 }; st.animals.push(a); return a; };
    const deer = mk('e2e-w93-deer', 'deer'), wolf = mk('e2e-w93-wolf', 'wolf');
    const put = (an: any, a: number, above: number) => {
      const r = edgeR(a, above) ?? 60, x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r;
      an.x = x; an.z = z; an.y = tf.heightAt(x, z); an.yaw = Math.atan2(Math.cos(a), -Math.sin(a)); an.anim = 'walk'; an.fear = 0;
    };
    put(deer, a0, 0.6); put(wolf, a0, 0.85);
    await new Promise((res) => setTimeout(res, 500));
    const n0 = T().animal;
    let k = 0;
    await new Promise<void>((done) => { const id = setInterval(() => { put(deer, a0 + k * 0.003, 0.6); put(wolf, a0 - 0.004 + k * 0.003, 0.85); if (++k >= 70) { clearInterval(id); done(); } }, 100); });
    const rolled = T().animal - n0;
    // camera up the beach beside the middle of the ruts, looking down at them
    const aM = a0 + 45 * 0.003, rM = edgeR(aM, 0.7) ?? 60;
    const mx = L.x + Math.sin(aM) * rM, mz = L.z + Math.cos(aM) * rM, my = tf.heightAt(mx, mz);
    tf.camAt([mx + Math.sin(aM) * 4.2, my + 3.6, mz + Math.cos(aM) * 4.2], [mx, my, mz]);
    return { rolled, best: Math.round(best) };
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/world-w93-animal-tracks-956x440.png' });
  console.log('W93', JSON.stringify({ ...r, s: await page.evaluate(() => (window as any).__tfTracks) }));
  expect(r.rolled).toBeGreaterThan(25);
  await browser.close();
});
