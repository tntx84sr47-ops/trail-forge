import { test, expect } from '@playwright/test';
import { launch, tap, centerOf } from './helpers/touch';

/* eslint-disable @typescript-eslint/no-explicit-any */
const tf = (page: any, fn: string) => page.evaluate(`(() => { const tf = window.__tf; return ${fn}; })()`);

async function stock(page: any) {
  await page.evaluate(() => {
    const t = (window as any).__tf;
    for (const id of ['wood', 'stone', 'scrap', 'fiber', 'hide', 'meat']) {
      const row = t.state.inventory.find((i: any) => i.id === id);
      if (row) row.qty = 120;
      else t.state.inventory.push({ id, qty: 120 });
    }
    t.state.vitals.level = 6;
  });
}

async function put(page: any, id: string, dx: number, dz: number, mat: string) {
  await page.evaluate(
    ({ id, dx, dz, mat }: any) => {
      const t = (window as any).__tf;
      const p = t.state.player.position;
      const x = Math.round(p.x) + dx;
      const z = Math.round(p.z) + dz;
      t.command({ type: 'setMat', mat });
      t.command({ type: 'buildSelect', id });
      t.state.build.ghostX = x;
      t.state.build.ghostZ = z;
      t.state.build.ghostY = t.heightAt(x, z);
      t.state.build.canPlace = true;
      t.command({ type: 'buildPlace' });
      t.command({ type: 'buildCancel' });
    },
    { id, dx, dz, mat },
  );
}

async function openBuildAt(page: any, pick: string, dx: number, dz: number, hurt = false) {
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(900);
  await page.evaluate(
    ({ pick, dx, dz, hurt }: any) => {
      const t = (window as any).__tf;
      const b = t.state.builds.find((x: any) => x.id === pick && x.owner);
      if (hurt) b.hp = 40;
      t.state.player.position.x = b.x + dx;
      t.state.player.position.z = b.z + dz;
      t.command({ type: 'openPanel', panel: 'build' });
    },
    { pick, dx, dz, hurt },
  );
}

test('Q2: stone house with a door, locks, repair, collapse on real taps', async () => {
  test.setTimeout(120_000);
  const { page, cdp, browser } = await launch(undefined, '?gpu=1');
  page.setDefaultTimeout(15_000);
  await stock(page);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.command({ type: 'look', yaw: 0, pitch: -0.2 });
    t.command({ type: 'toggleWard' });
  });
  await put(page, 'foundation', 0, 3, 'stone');
  await put(page, 'foundation', 2, 3, 'stone');
  await put(page, 'wall', 0, 5, 'stone');
  await put(page, 'door', 2, 5, 'wood');
  await put(page, 'roof', 1, 5, 'wood');
  expect(await tf(page, 'tf.state.builds.filter((b) => b.owner).length')).toBe(5);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.command({ type: 'openPanel', panel: null });
    t.state.player.position.z -= 3;
    t.command({ type: 'look', yaw: 0, pitch: -0.12 });
  });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: 'docs/shots/Q2-house-land.png' });

  // door: stand next to it, open the build panel, lock with a real tap
  await openBuildAt(page, 'door', 1.2, 0);
  await page.waitForSelector('#panel .build-near [data-bn="lock"]');
  await tap(cdp, await centerOf(page, '#panel .build-near [data-bn="lock"]'), 90);
  await expect.poll(() => tf(page, "tf.state.builds.find((b) => b.id === 'door').locked")).toBe(true);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/Q2-build-panel-land.png' });

  // hurt a foundation, repair with a real tap
  await openBuildAt(page, 'foundation', 0, -2, true);
  await page.waitForSelector('#panel .build-near [data-bn="repair"]');
  const hp0 = await tf(page, "tf.state.builds.find((b) => b.id === 'foundation' && b.owner).hp");
  await tap(cdp, await centerOf(page, '#panel .build-near [data-bn="repair"]'), 90);
  await expect
    .poll(() => tf(page, "tf.state.builds.find((b) => b.id === 'foundation' && b.owner).hp"))
    .toBeGreaterThan(hp0 + 20);

  // take the foundations apart: wall, door and roof hang on them and fall — Hardcore only (owner Q7, W18)
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.command({ type: 'setFamily', on: false });
    t.state.parental.hardcoreUnlocked = true;
  });
  for (let i = 0; i < 2; i++) {
    await openBuildAt(page, 'foundation', 0, -2);
    await page.waitForSelector('#panel .build-near [data-bn="demolish"]');
    await tap(cdp, await centerOf(page, '#panel .build-near [data-bn="demolish"]'), 90);
    await page.waitForTimeout(400);
  }
  await expect.poll(() => tf(page, 'tf.state.builds.filter((b) => b.owner).length')).toBe(0);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/Q2-collapse-land.png' });
  await browser.close();
});

test('Q3: cart cargo and trade panel with real taps', async () => {
  test.setTimeout(240_000);
  const { page, cdp, browser } = await launch(undefined, '?gpu=1');
  await stock(page);
  await page.evaluate(() => {
    const t = (window as any).__tf;
    const p = t.state.player.position;
    t.state.cart = { id: 'c1', x: p.x + 2.5, y: t.heightAt(p.x + 2.5, p.z), z: p.z, yaw: 0, hitchedHorseId: null };
    t.command({ type: 'openPanel', panel: 'cart' });
  });
  await page.waitForSelector('#panel [data-cl="wood"]');
  await tap(cdp, await centerOf(page, '#panel [data-cl="wood"]'), 90);
  await expect.poll(() => tf(page, 'tf.state.cart.cargo?.wood ?? 0')).toBe(10);
  await tap(cdp, await centerOf(page, '#panel [data-cl="stone"]'), 90);
  await expect.poll(() => tf(page, 'tf.state.cart.cargo?.stone ?? 0')).toBe(10);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/Q3-cart-panel-land.png' });
  await browser.close();
});

test('Q4/Q5: Florida storm, photo album, procedural sound', async () => {
  test.setTimeout(150_000);
  const { page, cdp, browser } = await launch(undefined, '?gpu=1');
  page.setDefaultTimeout(15_000);
  await page.evaluate(() => (window as any).__tf.command({ type: 'newGame', mapId: 'florida', character: 'hero' }));
  await page.waitForTimeout(2500);
  expect(await tf(page, 'tf.state.mapId')).toBe('florida');
  expect(await tf(page, 'tf.state.season')).toBe('wet');

  // real tap unlocks audio and plays the UI click
  const menuBtn = await centerOf(page, '#menuBtn, [data-act="menu"]');
  await tap(cdp, menuBtn, 90);
  await page.waitForTimeout(800);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));
  await page.waitForTimeout(900);
  await tap(cdp, await centerOf(page, '[data-act="bag"]'), 90);
  await page.waitForTimeout(500);
  await page.evaluate(() => (window as any).__tf.command({ type: 'openPanel', panel: null }));

  // photo of the nearest animal: step in front of an ibis/heron/deer/anole if any, else the first animal
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.state.weather = 'storm';
    t.state.timeOfDay = 0.55;
    const a = t.state.animals.find((x: any) => ['heron', 'ibis', 'deer', 'iguana', 'raccoon'].includes(x.kind)) ?? t.state.animals[0];
    t.state.player.position.x = a.x - 7;
    t.state.player.position.z = a.z;
    t.state.player.position.y = t.heightAt(a.x - 7, a.z) + 1;
    t.command({ type: 'look', yaw: Math.PI / 2, pitch: -0.12 });
    t.command({ type: 'snapAnimal' });
  });
  expect(await tf(page, 'tf.state.album.length')).toBeGreaterThanOrEqual(1);
  await page.waitForTimeout(12000);
  await page.screenshot({ path: 'docs/shots/Q4-florida-storm-land.png' });

  // walk across grass (A2: footsteps follow the walking animation phase, so the hero must really move; teleporting is silent)
  await page.evaluate(() => (window as any).__tf.command({ type: 'look', yaw: 0, pitch: 0 }));
  await page.keyboard.down('KeyW');
  for (let i = 0; i < 60; i++) {
    const heard = await page.evaluate(() => ((window as any).__tf.audio().seen as string[]).some((s) => s.startsWith('step-')));
    if (heard) break;
    await page.waitForTimeout(500);
  }
  await page.keyboard.up('KeyW');
  await page.evaluate(() => {
    const t = (window as any).__tf;
    t.state.weather = 'clear';
    t.state.timeOfDay = 0.5;
  });
  await page.waitForTimeout(6000);
  const audio = await tf(page, 'tf.audio()');
  console.log('audio probe', JSON.stringify(audio));
  expect(audio.running).toBe(true);
  expect(audio.seen.some((s: string) => s.startsWith('step-'))).toBe(true);
  expect(audio.seen).toContain('ui-click');
  expect(audio.seen.some((s: string) => s.startsWith('music-'))).toBe(true);
  expect(Object.keys(audio.beds).length).toBeGreaterThanOrEqual(3);

  await page.evaluate(() => {
    const t = (window as any).__tf;
    for (const k of ['manatee', 'alligator', 'heron', 'iguana', 'gecko']) if (!t.state.album.includes(k)) t.state.album.push(k);
    t.command({ type: 'openPanel', panel: 'album' });
  });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/shots/Q4-album-land.png' });
  await browser.close();
});
