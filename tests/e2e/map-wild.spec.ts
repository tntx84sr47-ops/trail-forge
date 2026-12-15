/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * MAP-WILD (COMBAT): on the v2 world map the known spawn zones are soft territory patches with the glyphs of the
 * creatures out now; the Murk nests are dark marks (a burnt one grey and crossed); an adult tap on a zone's pill opens
 * its card (title, by day, at night). Then night: the forest pill shows the moon and the night creatures.
 * 956x440 emulated touch. Shots: docs/shots/map-wild-day-956x440.png, map-wild-card-956x440.png, map-wild-night-956x440.png.
 */
test('wild zones on the world map: day glyphs, nests, a zone card, night glyphs', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    (window as any).__mwTime = 0.42;
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = (window as any).__mwTime; }, 50);
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:meadow', 'region:lake', 'region:ridge', 'region:lighthouse'];
    st.combat ??= {};
    st.combat.nests = { ...(st.combat.nests ?? {}), nest_forest_1: { b: 3 } }; // one nest already burnt (NEST_BURN_SEC)
    (window as any).__tfB1.wild.cardMs = 20000; // SwiftShader frames are slow: hold the card for the shot
  });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const day = await page.evaluate(() => { const w = (window as any).__tfB1.wild; return { zones: w.zones, nests: w.nests, burnt: w.burnt, glyphs: w.glyphs, night: w.night, at: w.at }; });
  await page.screenshot({ path: 'docs/shots/map-wild-day-956x440.png' });
  console.log('MW day', JSON.stringify(day));
  expect(day.zones).toBeGreaterThanOrEqual(3);
  expect(day.night).toBe(false);
  expect(day.glyphs.flat()).toContain('🐺');
  expect(day.nests).toBeGreaterThanOrEqual(2);
  expect(day.burnt).toBe(1);

  // tap the forest pill (the one with a wolf first): its card
  const i = day.glyphs.findIndex((g: string[]) => g[0] === '🐺');
  const pt = await page.evaluate((s: number[]) => {
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const rr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: rr.left + (s[0] * rr.width) / side, y: rr.top + (s[1] * rr.height) / side };
  }, day.at[i]);
  await tap(cdp, pt);
  await page.waitForTimeout(700);
  const card = await page.evaluate(() => (window as any).__tfB1.wild.card as string[]);
  await page.screenshot({ path: 'docs/shots/map-wild-card-956x440.png' });
  console.log('MW card', JSON.stringify(card));
  expect(card[0]).toMatch(/Лесные звери|Forest creatures|Ridge creatures|Звери хребта/);
  expect(card.join(' | ')).toMatch(/By day: |Днём: /);
  expect(card.join(' | ')).toMatch(/At night: |Ночью: /);

  // night: the moon and the night creatures
  const night = await page.evaluate(async () => {
    (window as any).__mwTime = 0.9;
    await new Promise((r) => setTimeout(r, 1500));
    const w = (window as any).__tfB1.wild;
    return { night: w.night, glyphs: w.glyphs };
  });
  await page.screenshot({ path: 'docs/shots/map-wild-night-956x440.png' });
  console.log('MW night', JSON.stringify(night));
  expect(night.night).toBe(true);
  expect(night.glyphs.flat()).toContain('🦝');
  expect(night.glyphs.flat()).toContain('🕷️');
  await browser.close();
});

/**
 * MAP-WILD-2: the hero walks into the forest territory with two live wolves the forest zone sent out: the round minimap
 * rim turns the zone colour with its creatures at the top, and the zone card says «Out there now: wolves ×2».
 * Shots: docs/shots/map-wild-minimap-956x440.png (cropped round map), map-wild-live-card-956x440.png.
 */
test('inside a territory: the minimap rim and the live line on the zone card', async () => {
  test.setTimeout(300_000);
  const SHARED = '/@fs' + (await import('node:path')).resolve('shared');
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const setup = await page.evaluate(async (shared) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = 0.42; }, 50);
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:meadow', 'region:lake', 'region:ridge', 'region:lighthouse'];
    (window as any).__tfB1.wild.cardMs = 20000;
    const sp = (await import(/* @vite-ignore */ shared + '/combat/spawn-provider.ts')).spawnProvider();
    const f = sp.zones(st).find((z: any) => z.id === 'forest_fauna');
    const p = st.player.position;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    p.x = f.x + 10; p.z = f.z + 10; p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.combat ??= {};
    const wolf = (uid: string, dx: number) => ({ uid, id: 'touched_wolf', zone: 'forest_fauna', x: f.x + dx, y: tf.heightAt(f.x + dx, f.z - 30), z: f.z - 30, yaw: 0, mode: 'idle', t: 0, bar: 50, barMax: 50, target: null, home: { x: f.x + dx, z: f.z - 30 } });
    const pack = [wolf('e2e-mw-w1', -4), wolf('e2e-mw-w2', 4)];
    setInterval(() => { for (const m of pack) { if (!st.combat.mobs.includes(m)) st.combat.mobs.push(m); m.mode = 'idle'; } }, 50);
    await new Promise((r) => setTimeout(r, 1500));
    return { zone: (window as any).__tfB1.miniWild.zone, glyphs: (window as any).__tfB1.miniWild.glyphs };
  }, SHARED);
  console.log('MW2 mini', JSON.stringify(setup));
  expect(setup.zone).toBe('forest_fauna');
  expect(setup.glyphs[0]).toBe('🐺');
  const mb = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((x) => x.dataset.lairs !== undefined && (x as HTMLCanvasElement).width < 400)!; const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  await page.screenshot({ path: 'docs/shots/map-wild-minimap-956x440.png', clip: { x: Math.max(0, mb.x - 140), y: Math.max(0, mb.y - 10), width: Math.min(956, mb.width + 160), height: Math.min(440, mb.height + 60) }, scale: 'css' });

  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const pt = await page.evaluate(() => {
    const w = (window as any).__tfB1.wild;
    const i = w.glyphs.findIndex((g: string[]) => g[0] === '🐺' && g.length === 3);
    const s = w.at[i];
    const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement;
    const rr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: rr.left + (s[0] * rr.width) / side, y: rr.top + (s[1] * rr.height) / side };
  });
  await tap(cdp, pt);
  await page.waitForTimeout(700);
  const card = await page.evaluate(() => (window as any).__tfB1.wild.card as string[]);
  await page.screenshot({ path: 'docs/shots/map-wild-live-card-956x440.png' });
  console.log('MW2 card', JSON.stringify(card));
  expect(card[0]).toMatch(/Forest creatures|Лесные звери/);
  expect(card.at(-1)).toMatch(/Out there now: wolves ×2|Сейчас здесь: волки ×2/);
  await browser.close();
});
