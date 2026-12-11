import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Sun/moon direction, glow and shadow window (ChatGPT M37 sky patches #1028 #1029 #1041 #1033): noon, dusk and night frames, on low ground and on a hill. */
test('sky light frames', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.weather = 'clear'; }, 100); tf.command({ type: 'setQuality', q: 'high' }); });
  await page.waitForTimeout(1500);
  const high = await page.evaluate(() => { const tf = (window as any).__tf; let best = { x: 0, z: 0, h: -1e9 }; for (let x = -300; x <= 300; x += 30) for (let z = -300; z <= 300; z += 30) { const h = tf.game.heightAt(x, z); if (h > best.h) best = { x, z, h }; } return best; });
  console.log('highest', JSON.stringify(high));
  const shots: [string, number, { x: number; z: number } | null][] = [['noon', 0.5, null], ['dusk', 0.72, null], ['night', 0.9, null], ['hill-dusk', 0.72, high]];
  for (const [name, tod, at] of shots) {
    await page.evaluate(({ tod, at }) => {
      const tf = (window as any).__tf; const st = tf.state; const p = st.player.position;
      if (at) { p.x = at.x; p.z = at.z; } else { p.x = 40; p.z = 40; }
      p.y = tf.game.heightAt(p.x, p.z) + 1; st.player.yaw = 0.8;
      clearInterval((window as any).__todT); (window as any).__todT = setInterval(() => { st.timeOfDay = tod; }, 50);
    }, { tod, at });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `test-results/sky-${process.env.SKY_TAG ?? 'new'}-${name}.png` }); // compare with SKY_TAG=old on a checkout without the patches
  }
  expect(errs).toEqual([]);
  await browser.close();
});
