import { test } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** FIN-3 acceptance frames: the ChatGPT art that is live in the game, one clean 956x440 frame each (HUD and story cards hidden,
 *  free camera at the object). The verdict per frame is written by a person in docs/shots/acceptance/README.md. SwiftShader. */
const DIR = 'docs/shots/acceptance';

test('acceptance frames', async () => {
  test.setTimeout(900_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2&jac=0');
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => {
    const tf = (window as any).__tf; document.getElementById('tutSkip')?.click();
    setInterval(() => { tf.state.quests.scenes.length = 0; if (tf.state.story) tf.state.story.card = null; tf.state.weather = 'clear'; }, 100);
    document.body.classList.add('tf-cutscene'); // the cutscene CSS hides #ui-root / #hud
    const st = document.createElement('style'); st.textContent = '#hud,#ui-root,.toast,[class*="story"]{visibility:hidden!important}'; document.head.append(st);
  });
  await page.waitForTimeout(3000);
  const shot = async (name: string) => { await page.waitForTimeout(1800); await page.screenshot({ path: `${DIR}/${name}-956x440.png` }); };
  const stand = (x: number, z: number, yaw = 0) => page.evaluate(({ x, z, yaw }) => {
    const tf = (window as any).__tf; const p = tf.state.player.position; p.x = x; p.z = z; p.y = tf.game.heightAt(x, z) + 1; tf.state.player.yaw = yaw;
  }, { x, z, yaw });

  // 1. hero looks, seen from the front-side with the free camera
  for (const [name, look] of [
    ['01-hero-tee-jeans', { top: 'long', bottom: 'jeans', shoes: 'boots' }],
    ['02-hero-vest-shorts', { top: 'vest', bottom: 'shorts', shoes: 'sneakers' }],
    ['03-hero-short-sleeve-woman', { gender: 'female', hairStyle: 'long', top: 'tee', bottom: 'jeans', shoes: 'boots' }],
  ] as const) {
    await stand(40, 40, 0.6);
    await page.evaluate((look) => {
      const tf = (window as any).__tf; tf.state.heroLook = { ...tf.state.heroLook, ...look };
      const p = tf.state.player.position; const y = tf.game.heightAt(p.x, p.z);
      const c = tf.state.companion; c.x = p.x + 25; c.z = p.z + 25; // Adam out of the frame
      tf.camAt([p.x + 1.9, y + 1.5, p.z + 2.3], [p.x, y + 1.0, p.z]);
    }, look);
    await shot(name);
  }
  // 2. horse standing and mounted (side view)
  await stand(40, 40, 0);
  await page.evaluate(() => { const tf = (window as any).__tf; tf.camAt(null); tf.state.heroLook = { ...tf.state.heroLook, gender: 'male', hairStyle: 'short', top: 'long', bottom: 'jeans', shoes: 'boots' }; tf.command({ type: 'callHorse' }); });
  await page.waitForTimeout(5000);
  await page.evaluate(() => {
    const tf = (window as any).__tf; const h = tf.state.horses.find((q: any) => q.tamed) ?? tf.state.horses[0];
    h.x = 41.2; h.z = 40.8; h.y = tf.game.heightAt(h.x, h.z);
    const p = tf.state.player.position; const y = h.y;
    tf.camAt([h.x + 3.2, y + 1.3, h.z + 1.2], [h.x, y + 0.9, h.z]);
  });
  await shot('04-horse-standing-side');
  await page.evaluate(() => { (window as any).__tf.command({ type: 'mount' }); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; const y = p.y; tf.camAt([p.x + 4.2, y + 1.0, p.z], [p.x, y + 0.3, p.z]); });
  await shot('05-ride-side');
  await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'dismount' }); tf.camAt(null); });
  // 3. village
  const vid = await page.evaluate(() => (window as any).__tf.goVillageCenter('lakeside'));
  await page.waitForTimeout(3000);
  await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; const y = tf.game.heightAt(p.x, p.z); tf.camAt([p.x + 9, y + 4.5, p.z + 9], [p.x - 2, y + 0.8, p.z - 2]); });
  await shot('06-village-' + vid);
  // 4. bridge
  const b = await page.evaluate(() => (window as any).__tfBridges.find((q: any) => q.length > 6 && q.length < 25));
  if (b) {
    await stand(b.x + 9, b.z + 9);
    await page.evaluate((b) => { const tf = (window as any).__tf; const y = tf.game.heightAt(b.x, b.z) + 1; tf.camAt([b.x + 7, y + 3, b.z + 7], [b.x, y, b.z]); }, b);
    await shot('07-bridge');
  }
  // 5. boat
  const bt = await page.evaluate(() => { const bs = (window as any).__tf.state.boats ?? []; return bs[0] ? { x: bs[0].x, y: bs[0].y, z: bs[0].z } : null; });
  if (bt) {
    await stand(bt.x + 9, bt.z + 9);
    await page.evaluate((b: any) => { (window as any).__tf.camAt([b.x + 4.5, b.y + 2.2, b.z + 4.5], [b.x, b.y + 0.2, b.z]); }, bt);
    await shot('08-boat');
  }
  // 6. lake lantern at night
  const lk = await page.evaluate(() => (window as any).__tfLanternArt?.sites?.lake ?? null);
  if (lk) {
    await page.evaluate(() => { const st = (window as any).__tf.state; clearInterval((window as any).__todT); (window as any).__todT = setInterval(() => { st.timeOfDay = 0.9; }, 50); });
    await stand(lk.x + 6, lk.z + 6);
    await page.evaluate((l: any) => { const tf = (window as any).__tf; const y = tf.game.heightAt(l.x, l.z); tf.camAt([l.x + 4, y + 2.2, l.z + 4], [l.x, y + 1.2, l.z]); }, lk);
    await shot('09-lantern-night');
  }
  console.log('acceptance: vid', vid, 'bridge', !!b, 'boat', !!bt, 'lantern', !!lk);
  if (errs.length) console.log('PAGE ERRORS', JSON.stringify(errs.slice(0, 5)));
  await browser.close();
});
