/* S-5260b51 — real client 956x440, Family, audio unlocked by a real tap: a touched boar trotting past the player is heard
   — its footfalls play the existing hoof sound of the ground (half volume), at most one per 0.15 s; `played` counts the audio
   engine accepting the hoof-* sound. No shot (sound only). */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
test('S-5260b51: a walking boar is heard', async () => {
  test.setTimeout(150_000);
  const { browser, page } = await launch({ width: 956, height: 440 });
  await page.addStyleTag({ content: '#q1-scene,#tf-horse-aa,.toast-item,.thought-layer,#thoughtLayer{display:none!important}' });
  await page.mouse.click(30, 16); // a real pointerdown unlocks audio
  await page.evaluate(() => {
    document.getElementById('tutSkip')?.click();
    const tf = (window as any).__tf;
    const st = tf.state;
    st.familyMode = true;
    st.timeOfDay = 0.45;
    if (st.quests?.scenes) st.quests.scenes.length = 0;
    const p = st.player.position;
    p.x += 40; p.z -= 25; p.y = tf.heightAt(p.x, p.z) + 0.1;
    Object.assign(st.companions.jacqueline, { controller: 'ai', mode: 'stay', x: p.x - 20, z: p.z - 20 });
    st.combat.mobs = st.combat.mobs.filter((m: any) => Math.hypot(m.x - p.x, m.z - p.z) > 60);
    const x0 = p.x - 8, z = p.z + 5;
    st.combat.mobs.push({ uid: 'qa_trot', id: 'touched_boar', x: x0, y: tf.heightAt(x0, z), z, yaw: Math.PI / 2, mode: 'approach', t: 0, bar: 90, barMax: 90, home: { x: x0, z }, target: null });
    let x = x0;
    let last = performance.now();
    const walk = () => { // trots back and forth past the player, 3 m/s of game time
      const now = performance.now();
      const m = st.combat.mobs.find((q: any) => q.uid === 'qa_trot');
      if (m) {
        x += 3 * Math.min(0.05, (now - last) / 1000) * (Math.floor((now / 4000)) % 2 ? -1 : 1);
        m.x = x; m.z = z; m.y = tf.heightAt(x, z); m.mode = 'approach'; m.target = null;
      }
      last = now;
      requestAnimationFrame(walk);
    };
    walk();
  });
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.heavySteps.queued as number), { timeout: 60_000 }).toBeGreaterThanOrEqual(3);
  await expect.poll(() => page.evaluate(() => (window as any).__tfB1.heavySteps.played as number), { timeout: 30_000 }).toBeGreaterThanOrEqual(1);
  console.log('S-5260 heavy', JSON.stringify(await page.evaluate(() => (window as any).__tfB1.heavySteps))); // played = audioEngine.play returned true
  await browser.close();
});
