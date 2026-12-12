import { test, expect } from '@playwright/test';
import { launch } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** HERO v2 (H10 contract): the Blender-built GLB is mounted on the adult hero and driven by the game's own joints. Idle, walk, run frames at 956x440
 *  with a free side camera; the default game (no flag) loads nothing. The mesh is the CONTRACT DUMMY, not character art. */
const FLAG = '?jac=0&herov2=hero-contract-dummy';
const G1 = '?jac=0&herov2=hero-g1-adult-male';
const FA = '?jac=0&herov2=hero-g1-father-a';
const FS = '?jac=0&herov2=hero-g1-father-a-starter';  // H08: the same father in the starter outfit (shirt, trousers, belt, boots)

for (const [flag, tag, bones] of [[FLAG, 'dummy', 12], [G1, 'g1', 15], [FA, 'father-a', 15], [FS, 'father-a-starter', 15]] as const) test(`hero v2 ${tag}: follows the hero joints (idle, walk, run)`, async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, flag);
  const errs: string[] = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.evaluate(() => { const tf = (window as any).__tf; document.getElementById('tutSkip')?.click(); setInterval(() => { tf.state.quests.scenes.length = 0; tf.state.timeOfDay = 0.5; tf.state.weather = 'clear'; }, 100); const p = tf.state.player.position; p.x = 40; p.z = 40; p.y = tf.game.heightAt(40, 40) + 1; for (const h of tf.state.horses) { h.x = 90; h.z = 90; } tf.state.companion.x = 80; tf.state.companion.z = 80; });
  await expect.poll(() => page.evaluate(() => (window as any).__tfHeroV2.active), { timeout: 60_000 }).toBe(1);
  const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('V2', JSON.stringify(st));
  expect(st.error).toBe('');
  expect(st.bones).toBe(bones);
  expect(st.hiddenOld).toBeGreaterThan(5);
  // look at the new mesh alone: the worn gear (shirt, trousers, boots, bag) hangs on the sockets and stays in the game, hide it for these frames
  await page.evaluate(() => { const tf = (window as any).__tf; const root = tf.scene.getObjectByName('char-hero-adult'); for (const n of ['gear-vest', 'gear-pants', 'gear-boot-l', 'gear-boot-r', 'gear-glove-l', 'gear-glove-r', 'gear-bag', 'gear-hat']) { const o = root.getObjectByName(n); if (o) o.visible = false; } });
  // a FIXED side camera 3.4 m east of the path: the hero walks past it along -z (yaw PI), real keys, no teleports
  await page.evaluate(() => { const tf = (window as any).__tf; const p = tf.state.player.position; tf.state.player.yaw = Math.PI; const y = p.y; tf.camAt([p.x + 3.4, y + 0.9, p.z - 3.6], [p.x, y + 0.85, p.z - 3.6]); document.body.classList.add('tf-cutscene'); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `docs/hero/game/hero-v2-${tag}-idle-956x440.png` });
  const where = () => page.evaluate(() => { const p = (window as any).__tf.state.player.position; return { x: p.x, z: p.z }; });
  const z0 = (await where()).z;
  await page.keyboard.down('KeyW');
  for (const [i, ms] of [600, 500, 500].entries()) { await page.waitForTimeout(ms); await page.screenshot({ path: `docs/hero/game/hero-v2-${tag}-walk${i + 1}-956x440.png` }); }
  const zWalk = (await where()).z;
  await page.keyboard.down('ShiftLeft');
  for (const [i, ms] of [600, 400, 400].entries()) { await page.waitForTimeout(ms); await page.screenshot({ path: `docs/hero/game/hero-v2-${tag}-run${i + 1}-956x440.png` }); }
  const zRun = (await where()).z;
  await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
  console.log('Z', z0, zWalk, zRun);
  expect(z0 - zWalk).toBeGreaterThan(1.5); // the hero really walked (-z)
  expect(zWalk - zRun).toBeGreaterThan(1.5);
  const after = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  console.log('V2 after', JSON.stringify(after));
  expect(after.frames).toBeGreaterThan(20);
  expect(after.maxBoneDeg).toBeGreaterThan(15); // the legs and arms really swing: the bones follow the joints
  expect(errs).toEqual([]);
  await browser.close();
});

test('hero v2: no flag = nothing loaded', async () => {
  test.setTimeout(200_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?jac=0');
  await page.evaluate(() => document.getElementById('tutSkip')?.click());
  await page.waitForTimeout(4000);
  const st = await page.evaluate(() => ({ ...(window as any).__tfHeroV2 }));
  expect(st.requested).toBe(0);
  expect(st.mounted).toBe(0);
  await browser.close();
});
