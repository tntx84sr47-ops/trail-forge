/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * EYESHINE (COMBAT): at night a wolf and a raccoon looking at the hero's lantern show shining eyes; a wolf looking
 * away and a Crew man do not; by day nothing shines. Shots: docs/shots/eyeshine-night-956x440.png, eyeshine-day-956x440.png.
 */
async function scene(page: any, tod: number) {
  return page.evaluate(async (tod: number) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    (window as any).__esTod = tod;
    const p = st.player.position;
    if (!(window as any).__esPack) {
      document.getElementById('tutSkip')?.click();
      st.player.mounted = false;
      for (const h of st.horses) h.mounted = false;
      const cx = p.x + 70, cz = p.z + 40; // open ground away from the camp
      p.x = cx; p.z = cz; p.y = tf.heightAt(cx, cz) + 0.1;
      const mob = (uid: string, id: string, dx: number, dz: number, face: boolean) => {
        const x = cx + dx, z = cz + dz;
        // yaw (atan2 dx, dz): looking at the hero / camera, or away
        const yaw = Math.atan2(cx - x, cz + 3 - z) + (face ? 0 : Math.PI);
        return { uid, id, x, y: tf.heightAt(x, z), z, yaw, yaw0: yaw, mode: 'idle', t: 0, bar: 50, barMax: 50, target: null, home: { x, z } };
      };
      (window as any).__esPack = [mob('e2e-es-w1', 'touched_wolf', -2.2, -9, true), mob('e2e-es-r1', 'touched_raccoon', 1.6, -7, true), mob('e2e-es-w2', 'touched_wolf', 4.5, -11, false), mob('e2e-es-c1', 'artel_scout', -5.5, -10, true)];
      st.combat ??= {};
      setInterval(() => {
        st.timeOfDay = (window as any).__esTod;
        st.weather = 'clear';
        if (st.story) st.story.card = null;
        for (const m of (window as any).__esPack) {
          if (!st.combat.mobs.includes(m)) st.combat.mobs.push(m);
          m.mode = 'idle';
          m.x = m.home.x; m.z = m.home.z; m.yaw = m.yaw0;
        }
      }, 30);
      tf.camAt([cx, tf.heightAt(cx, cz + 3) + 1.9, cz + 3], [cx, tf.heightAt(cx, cz - 9) + 0.6, cz - 9]);
    }
    await new Promise((r) => setTimeout(r, 2500));
    const e = (window as any).__tfB1.eyeshine;
    return { drawn: e.drawn, max: e.max, ids: e.ids, dark: e.dark, off: e.off };
  }, tod);
}

test('eyes shine back in the lantern light at night', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  const night = await scene(page, 0.92);
  console.log('ES night', JSON.stringify(night));
  await page.screenshot({ path: 'docs/shots/eyeshine-night-956x440.png' });
  expect(night.off).toBe(false);
  expect(night.dark).toBe(1);
  expect(night.ids).toContain('touched_wolf');
  expect(night.ids).toContain('touched_raccoon');
  expect(night.ids).not.toContain('artel_scout');
  expect(night.drawn).toBe(4); // wolf + raccoon facing: 2 eyes each; the wolf looking away: none
  const crop = { x: 330, y: 150, width: 300, height: 160 };
  await page.screenshot({ path: 'docs/shots/eyeshine-night-crop-300x160.png', clip: crop });
  const day = await scene(page, 0.45);
  console.log('ES day', JSON.stringify(day));
  await page.screenshot({ path: 'docs/shots/eyeshine-day-956x440.png' });
  expect(day.drawn).toBe(0);
  await browser.close();
});
