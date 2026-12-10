import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Bellows beside the furnace and a coal bed at its mouth (ChatGPT forge-station-art); ?workshopart=0 off. */
test('forge art: bellows and coals by the furnace', async () => {
  test.setTimeout(240_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; }, 100);
    const p = tf.state.player.position; p.x = 36; p.z = 43.2; p.y = tf.game.heightAt(36, 43.2) + 1;
    tf.state.player.yaw = Math.PI / 2;
    for (const h of tf.state.horses) { h.x = 90; h.z = 90; }
    tf.state.builds = tf.state.builds.filter((x: any) => !String(x.uid).startsWith('w'));
    // the furnace 3.2 m ahead, its mouth turned to the camera behind the hero (rot = yaw toward the hero)
    tf.state.builds.push({ uid: 'wfurn', id: 'furnace', mat: 'stone', x: 40.5, y: tf.game.heightAt(40.5, 45.2), z: 45.2, rot: (window as any).__rot ?? Math.PI });
  });
  await page.waitForTimeout(3000);
  await page.evaluate(() => { (window as any).__tf.state.craftQueue = [{ recipeId: 'craft_ingot', qty: 1, progress: 0.4, duration: 60 }]; });
  for (const [k, rot] of [Math.PI, Math.PI / 2, -Math.PI / 2, 0].entries()) {
    await page.evaluate((rot) => { const b = (window as any).__tf.state.builds.find((x: any) => x.uid === 'wfurn'); b.rot = rot; }, rot);
    await page.waitForTimeout(1800);
    await page.screenshot({ path: k === 0 ? 'docs/shots/lead-forge-working-956x440.png' : `test-results/lead-forge-${k}.png` });
  }
  const w = await page.evaluate(() => (window as any).__tfWorkshopArt);
  console.log('forge', JSON.stringify(w));
  expect(w.candidates).toBeGreaterThan(0);
  expect(errs).toEqual([]);
  await browser.close();
});
