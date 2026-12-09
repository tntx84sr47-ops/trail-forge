import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

type Rig = { meshes: number; names: string[]; colors: string[]; maps: string[] };

test('H9: hero is a separate adult model; character editor works by touch; Jacqueline keeps cast/ponytail', async () => {
  test.setTimeout(150_000);
  const { browser, page, cdp } = await launch(undefined, '?gpu=1');
  await page.waitForFunction(() => (window as any).__tf.rigInfo().jacqueline.maps.length > 0, null, { timeout: 60_000 });
  await page.waitForTimeout(500);

  const rigs = () => page.evaluate(() => (window as any).__tf.rigInfo() as { hero: Rig; jacqueline: Rig; heroId: string });
  const r0 = await rigs();
  expect(r0.heroId).toBe('hero');
  expect(r0.jacqueline.names).toContain('cast');
  expect(r0.jacqueline.names).toContain('ponytail');
  expect(r0.hero.names).not.toContain('cast');
  expect(r0.hero.names).not.toContain('ponytail');
  expect(r0.hero.maps.length, 'hero has no photo textures (face/freckles/cast)').toBe(0);
  expect(r0.jacqueline.maps.length).toBeGreaterThan(0);
  expect(r0.hero.meshes).not.toBe(r0.jacqueline.meshes);
  expect(r0.hero.colors.join()).not.toBe(r0.jacqueline.colors.join());
  const defaults = await page.evaluate(() => (window as any).__tf.state.heroLook);
  expect(defaults).toMatchObject({ gender: 'male', hairStyle: 'short', beard: 'none', hairColor: '#15100c' });

  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    tf.command({ type: 'look', yaw: 0.4, pitch: -0.08 });
  });
  // open the editor from the pause menu with a real tap
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: 'pause' }));
  await page.waitForSelector('[data-m="hero"]');
  await page.evaluate(() => document.querySelector('[data-m="hero"]')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(200);
  await tap(cdp, await centerOf(page, '[data-m="hero"]'));
  await page.waitForSelector('.hero-sheet');
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBe('hero');
  const done = await page.evaluate(() => {
    const r = document.querySelector('[data-hdone]')!.getBoundingClientRect();
    return r.bottom <= innerHeight && r.height >= 44;
  });
  expect(done, 'Done button inside viewport').toBe(true);

  const tapEl = async (sel: string) => {
    await page.evaluate((q) => document.querySelector(q)!.scrollIntoView({ block: 'center' }), sel);
    await page.waitForTimeout(120);
    await tap(cdp, await centerOf(page, sel));
  };
  const look = () => page.evaluate(() => ({ ...(window as any).__tf.state.heroLook }));
  await tapEl('[data-hk="gender"][data-hv="female"]');
  expect((await look()).gender).toBe('female');
  expect(await page.locator('[data-hk="beard"]').count(), 'beard row hidden for women').toBe(0);
  await tapEl('[data-hk="gender"][data-hv="male"]');
  await tapEl('[data-hk="skin"][data-hv="3"]'); // body tab
  await tapEl('[data-htab="hair"]'); // LEAD S-79d10da: the window has Body / Hair / Clothes tabs
  await tapEl('[data-hk="hairStyle"][data-hv="long"]');
  await tapEl('[data-hk="hairColor"][data-hv="#a8742f"]');
  await tapEl('[data-hk="beard"][data-hv="full"]');
  await tapEl('[data-htab="clothes"]');
  await tapEl('[data-hk="topColor"][data-hv="#c4553a"]');
  await tapEl('[data-hk="bottom"][data-hv="shorts"]');
  await tapEl('[data-hk="shoes"][data-hv="sneakers"]');
  await page.waitForTimeout(400);
  const l1 = await look();
  expect(l1).toMatchObject({ gender: 'male', hairStyle: 'long', hairColor: '#a8742f', skin: 3, beard: 'full', topColor: '#c4553a', bottom: 'shorts', shoes: 'sneakers' });
  await page.evaluate(() => (window as any).__tf.cameraBasis());
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/shots/H9-editor-land.png' });
  const r1 = await rigs();
  expect(r1.hero.names).toContain('hero-beard');
  expect(r1.hero.colors.join()).not.toBe(r0.hero.colors.join());
  expect(r1.hero.names).not.toContain('cast');

  await tap(cdp, await centerOf(page, '[data-hdone]'));
  expect(await page.evaluate(() => (window as any).__tf.state.panel)).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('tf.heroLook.v1'))).toContain('sneakers');

  // reset to the default dark short-haired man for the side-by-side shot
  await page.evaluate(() =>
    (window as any).__tf.command({
      type: 'setHeroLook',
      look: { hairStyle: 'short', hairColor: '#15100c', skin: 1, beard: 'none', topColor: '#9eb6d4', bottom: 'jeans', shoes: 'boots' },
    }),
  );
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    tf.goVillageCenter('lakeside');
    tf.command({ type: 'setQuality', q: 'medium' });
    const st = tf.state;
    st.timeOfDay = 0.42;
    st.weather = 'clear';
    tf.command({ type: 'look', yaw: 0.4, pitch: -0.08 });
    for (let i = 0; i < 6; i++) tf.tick(0.05);
    const p = st.player;
    const fwd = { x: Math.sin(p.yaw), z: Math.cos(p.yaw) };
    const right = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    p.position.x += 0;
    const j = st.companions.jacqueline;
    j.controller = 'ai';
    j.mode = 'stay';
    j.x = p.position.x - right.x * 1.25 + fwd.x * 0.2;
    j.z = p.position.z - right.z * 1.25 + fwd.z * 0.2;
    j.y = tf.game.heightAt(j.x, j.z);
    j.yaw = p.yaw + Math.PI;
    j.anim = 'idle';
    tf.turnHeroAround(true);
    tf.command({ type: 'move', x: 0, z: 0 });
    tf.tick(0.02);
    tf.cameraBasis();
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/H9-hero-vs-jac-land.png' });
  await browser.close();
});
