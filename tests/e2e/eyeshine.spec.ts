/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/**
 * EYESHINE (COMBAT): at night a wolf and a raccoon looking at the hero's lantern show shining eyes; a wolf looking
 * away and a Crew man do not; by day nothing shines. Shots: docs/shots/eyeshine-night-956x440.png, eyeshine-day-956x440.png.
 * NIGHT-EYES: blinks (sampled over 6 s), wolf-spider sparkles in the grass, watching pairs on the minimap.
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
        if (st.quests?.scenes) st.quests.scenes.length = 0;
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
    // NIGHT-EYES: sample 6 s — the eyes blink now and then; spiders sparkle in the grass; the minimap shows watchers
    const drawn: number[] = [];
    let spiders = 0, mini = 0, watchers = 0, ids: string[] = [];
    for (let i = 0; i < 120; i++) {
      drawn.push(e.drawn);
      spiders = Math.max(spiders, e.spiders);
      mini = Math.max(mini, e.mini);
      watchers = Math.max(watchers, e.watchers);
      if (e.ids.length > ids.length) ids = e.ids.slice();
      await new Promise((r) => setTimeout(r, 50));
    }
    return { drawn: Math.max(...drawn), dips: drawn.filter((d) => d < Math.max(...drawn)).length, max: e.max, ids, dark: e.dark, off: e.off, spiders, mini, watchers };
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
  expect(night.watchers).toBe(2);
  expect(night.mini).toBe(2); // two watching pairs on the minimap
  expect(night.spiders).toBeGreaterThan(2); // wolf-spider eyes sparkle in the grass near the lantern
  expect(night.dips).toBeLessThan(40); // blinks are short (SwiftShader frames are slow, so a blink may span samples)
  const mm = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((k) => (k as HTMLCanvasElement).dataset.lairs !== undefined) as HTMLCanvasElement | undefined; const r = c?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; });
  if (mm) await page.screenshot({ path: 'docs/shots/night-eyes-minimap-crop.png', clip: mm });
  const crop = { x: 330, y: 150, width: 300, height: 160 };
  await page.screenshot({ path: 'docs/shots/eyeshine-night-crop-300x160.png', clip: crop });
  // the grass from the hero's eye height: wolf-spider eyes sparkle a few metres out
  await page.evaluate(() => {
    const tf = (window as any).__tf, p = tf.state.player.position;
    // a step in front of the hero (the horse stands beside them), at eye height, looking down the lantern's line
    tf.camAt([p.x, tf.heightAt(p.x, p.z - 2) + 1.5, p.z - 2], [p.x, tf.heightAt(p.x, p.z - 8), p.z - 8]);
    for (const e of document.querySelectorAll('body *')) if (!(e instanceof HTMLCanvasElement) && !e.querySelector('canvas')) e.classList.add('tf-es-hide');
  });
  await page.addStyleTag({ content: '.tf-es-hide{visibility:hidden!important}' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/night-eyes-grass-956x440.png' });
  const grass = await page.evaluate(() => (window as any).__tfB1.eyeshine.spiders);
  const at = await page.evaluate(() => { const tf = (window as any).__tf; return (window as any).__tfB1.eyeshine.at.map((q: number[]) => [q, tf.screenOf(q[0], q[1], q[2])]); });
  console.log('ES grass spiders', grass, JSON.stringify(at));
  expect(grass).toBeGreaterThan(0);
  await page.evaluate(() => { for (const e of document.querySelectorAll('.tf-es-hide')) e.classList.remove('tf-es-hide'); const tf = (window as any).__tf, p = tf.state.player.position, cx = p.x, cz = p.z; tf.camAt([cx, tf.heightAt(cx, cz + 3) + 1.9, cz + 3], [cx, tf.heightAt(cx, cz - 9) + 0.6, cz - 9]); });
  const day = await scene(page, 0.45);
  console.log('ES day', JSON.stringify(day));
  await page.screenshot({ path: 'docs/shots/eyeshine-day-956x440.png' });
  expect(day.drawn).toBe(0);
  expect(day.spiders).toBe(0);
  expect(day.mini).toBe(0);
  await browser.close();
});
