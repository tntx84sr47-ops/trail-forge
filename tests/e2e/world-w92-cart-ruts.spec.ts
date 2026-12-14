/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W92 CART-RUTS in the real client (family world v1): the family cart rolls along the lake beach and leaves two
 * continuous wheel ruts in the sand; standing still it leaves nothing more. HUD hidden, free camera.
 * SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w92-cart-ruts-956x440.png.
 */
test('the family cart rolls two wheel ruts into the beach sand', async () => {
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
    // the hero waits up the meadow (no footprints in the shot); the cart rolls along the sand 0.7 m above the water
    const p = st.player.position, rh = (edgeR(a0, 0.35) ?? 60) + 25;
    p.x = L.x + Math.sin(a0) * rh; p.z = L.z + Math.cos(a0) * rh; p.y = tf.heightAt(p.x, p.z) + 0.5;
    const put = (a: number) => {
      const r = edgeR(a, 0.7) ?? 60, x = L.x + Math.sin(a) * r, z = L.z + Math.cos(a) * r, y = tf.heightAt(x, z);
      const dx = Math.cos(a), dz = -Math.sin(a); // heading along the beach (increasing bearing)
      const c = st.cart, b = st.builds.find((q: any) => q.uid === c.id);
      c.x = x; c.z = z; c.y = y; c.yaw = Math.atan2(dx, dz);
      b.x = x; b.z = z; b.y = y; b.rot = Math.atan2(-dz, dx);
    };
    {
      const r = edgeR(a0, 0.7) ?? 60, x = L.x + Math.sin(a0) * r, z = L.z + Math.cos(a0) * r;
      st.builds.push({ uid: 'e2e-cart-w92', id: 'cart', mat: 'wood', x, y: tf.heightAt(x, z), z, rot: 0, hp: 200, maxHp: 200 });
      st.cart = { id: 'e2e-cart-w92', x, y: tf.heightAt(x, z), z, yaw: 0, hitchedHorseId: null, cargo: {} };
      put(a0);
    }
    await new Promise((res) => setTimeout(res, 500));
    const w0 = T().wheel;
    let k = 0;
    await new Promise<void>((done) => { const id = setInterval(() => { put(a0 + k * 0.003); if (++k >= 70) { clearInterval(id); done(); } }, 100); });
    const rolled = T().wheel - w0;
    const w1 = T().wheel;
    await new Promise((res) => setTimeout(res, 1500)); // standing still: no new ruts
    const still = T().wheel - w1;
    // camera up the beach beside the middle of the ruts, looking down at them
    const aM = a0 + 35 * 0.003, rM = edgeR(aM, 0.7) ?? 60;
    const mx = L.x + Math.sin(aM) * rM, mz = L.z + Math.cos(aM) * rM, my = tf.heightAt(mx, mz);
    tf.camAt([mx + Math.sin(aM) * 4.5, my + 4.2, mz + Math.cos(aM) * 4.5], [mx, my, mz]);
    return { rolled, still, best: Math.round(best) };
  });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: 'docs/shots/world-w92-cart-ruts-956x440.png' });
  console.log('W92', JSON.stringify({ ...r, s: await page.evaluate(() => (window as any).__tfTracks) }));
  expect(r.rolled).toBeGreaterThan(20);
  expect(r.still).toBe(0);
  await browser.close();
});
