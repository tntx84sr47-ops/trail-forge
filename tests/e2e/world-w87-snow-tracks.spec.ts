/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * WORLD W87 SNOW-TRACKS (S-2ffc5fb) in the real client (v2): on the high ridge, with the live snowline pinned low, the hero
 * walks a curve and a horse trots beside; both leave prints (footprints / hoof pairs) in the snow; with ?tracks=0 none.
 * HUD hidden, free camera. SwiftShader, 956x440 (not an iPhone). Shot: docs/shots/world-w87-snow-tracks-956x440.png.
 */
async function walk(search: string, shot?: string): Promise<{ prints: number; laid: number; on: boolean }> {
  const { browser, page } = await launch({ width: 956, height: 440 }, search);
  await page.addStyleTag({ content: '#hud,#ui-root,.toast,[class*="story"],#tf-region-card,#pwaHint{visibility:hidden!important}' });
  await page.evaluate(async () => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    document.body.classList.add('tf-cutscene');
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; tf.state.timeOfDay = 0.42; }, 100);
    // a gentle, snowy shoulder below the highest top
    let best = { x: -650, z: -490, y: -1e9 };
    for (let x = -800; x <= -500; x += 10) for (let z = -640; z <= -340; z += 10) { const y = tf.heightAt(x, z); if (y > best.y) best = { x, z, y }; }
    (window as any).__tfSnow?.force(best.y - 70);
    const o = { x: best.x + 30, z: best.z + 30 };
    const p = tf.state.player.position;
    tf.state.player.mounted = false;
    for (const h of tf.state.horses) h.mounted = false;
    p.x = o.x; p.z = o.z; p.y = tf.heightAt(p.x, p.z) + 0.5;
    const h = tf.state.horses[0];
    if (h) { h.x = o.x + 2.5; h.z = o.z; }
    const y0 = tf.heightAt(o.x, o.z);
    tf.camAt([o.x - 7, y0 + 6.5, o.z + 13], [o.x + 1, y0, o.z + 5]);
    // walk a soft curve over ~5 s (the game's own movement is not needed: the tracks read positions)
    let k = 0;
    await new Promise<void>((done) => {
      const id = setInterval(() => {
        k++;
        const t = k * 0.25;
        p.x = o.x + Math.sin(t * 0.12) * 4; p.z = o.z + t; p.y = tf.heightAt(p.x, p.z) + 0.5;
        if (h) { h.x = o.x + 2.6 + Math.sin(t * 0.1) * 3; h.z = o.z + t * 0.9; h.yaw = 0; }
        if (k >= 48) { clearInterval(id); done(); }
      }, 100);
    });
  });
  await page.waitForTimeout(1500);
  if (shot) await page.screenshot({ path: shot });
  const s = await page.evaluate(() => ({ ...(window as any).__tfTracks, q: (window as any).__tf.state.quality, saver: (window as any).__tf.state.batterySaver, snow: (window as any).__tfSnow?.u }));
  await browser.close();
  return s;
}

test('hero and horse leave prints in the ridge snow', async () => {
  test.setTimeout(200_000);
  const s = await walk('?world=2&jac=0', 'docs/shots/world-w87-snow-tracks-956x440.png');
  console.log('W87', JSON.stringify(s));
  expect(s.on).toBe(true);
  expect(s.prints).toBeGreaterThan(12);
});

test('?tracks=0 leaves no prints', async () => {
  test.setTimeout(200_000);
  const s = await walk('?world=2&jac=0&tracks=0');
  expect(s.on).toBe(false);
  expect(s.prints).toBe(0);
});
