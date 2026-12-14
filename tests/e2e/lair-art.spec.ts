/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * LAIR-ART (COMBAT): every open-world boss lair has its own landmark in the world (v2), 1 merged mesh per lair, shown
 * near the camera only; wildflowers around the heart once the boss was finished. 956x440 emulated touch.
 * Shots: docs/shots/lair-art-<boss>-956x440.png (the hero stands outside the wake ring, facing the heart).
 */
const LAIRS = ['boss_breakwood', 'boss_murk_guardian', 'boss_squall', 'boss_white_elk', 'boss_lost_lights_turtle'];

test('LAIR-ART: a landmark at each open-world lair, flowers once calmed', async () => {
  test.setTimeout(420_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    tf.state.weather = 'clear';
    // clean shot: hide every DOM layer but the 3D canvas
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
  const seen: Record<string, unknown> = {};
  for (const id of LAIRS) {
    const r = await page.evaluate(async ([id, shared]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      // the lair centre: from the map model (same provider the sim uses)
      const arena = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === id);
      const art = (await import(/* @vite-ignore */ shared + '/combat/lair-art-model.ts')).lairArt(arena);
      const h = art.heart;
      const ox = h.x - arena.x;
      const oz = h.z - arena.z;
      const d = Math.hypot(ox, oz) || 1;
      // the hero stands behind the camera (outside the wake ring, out of frame); a free camera frames the heart
      const p = st.player.position;
      p.x = h.x + (ox / d) * 34;
      p.z = h.z + (oz / d) * 34;
      p.y = tf.game.heightAt(p.x, p.z) + 0.1;
      st.player.yaw = Math.atan2(h.x - p.x, h.z - p.z);
      const ex = h.x + (ox / d) * 19 + (oz / d) * 6;
      const ez = h.z + (oz / d) * 19 - (ox / d) * 6;
      tf.camAt([ex, tf.game.heightAt(ex, ez) + 4.5, ez], [h.x, tf.game.heightAt(h.x, h.z) + 1.6, h.z]);
      if (id === 'boss_white_elk') { st.combat ??= {}; st.combat.arenas = { ...(st.combat.arenas ?? {}), boss_white_elk: { wins: 1 } }; }
      await new Promise((r) => setTimeout(r, 2500));
      return { stats: { ...(window as any).__tfB1.lairArt }, bosses: (st.combat?.bosses ?? []).length };
    }, [id, SHARED] as const);
    console.log('LAIR-ART', id, JSON.stringify(r));
    seen[id] = r;
    expect((r as any).stats.ids).toContain(id);
    expect((r as any).bosses, 'standing outside the wake ring: no boss woke').toBe(0);
    await page.screenshot({ path: `docs/shots/lair-art-${id.replace('boss_', '')}-956x440.png` });
  }
  expect((seen.boss_white_elk as any).stats.flowers).toBeGreaterThan(0);
  await browser.close();
});

test('LAIR-ART-2: the landmark comes alive while its boss is awake; far silhouettes beyond 260 m', async () => {
  test.setTimeout(420_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.74; // dusk: the lights read
    tf.state.weather = 'clear';
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
  for (const id of LAIRS) {
    const r = await page.evaluate(async ([id, shared]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      const arena = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === id);
      const art = (await import(/* @vite-ignore */ shared + '/combat/lair-art-model.ts')).lairArt(arena);
      const h = art.heart;
      const ox = h.x - arena.x;
      const oz = h.z - arena.z;
      const d = Math.hypot(ox, oz) || 1;
      // the hero steps inside the wake ring (the boss wakes); the camera frames the heart from outside.
      // The last lair's boss is let go first (at most MAX_BOSSES awake at once).
      if (st.combat) st.combat.bosses = [];
      const p = st.player.position;
      p.x = arena.x + (ox / d) * 20;
      p.z = arena.z + (oz / d) * 20;
      p.y = tf.game.heightAt(p.x, p.z) + 0.1;
      const ex = h.x + (ox / d) * 17 + (oz / d) * 5;
      const ez = h.z + (oz / d) * 17 - (ox / d) * 5;
      tf.camAt([ex, tf.game.heightAt(ex, ez) + 4, ez], [h.x, tf.game.heightAt(h.x, h.z) + 2.2, h.z]);
      await new Promise((r) => setTimeout(r, 3500));
      return { ...(window as any).__tfB1.lairArt };
    }, [id, SHARED] as const);
    console.log('LAIR-ART-2', id, JSON.stringify({ awake: r.awake, fx: r.fx }));
    expect(r.awake).toContain(id);
    expect(r.fx).toBeGreaterThan(0);
    await page.screenshot({ path: `docs/shots/lair-awake-${id.replace('boss_', '')}-956x440.png` });
  }
  // far LOD: the family knows every region; a camera 400 m from the White Elk lair sees its silhouette, not its art
  const far = await page.evaluate(async ([shared]) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:ridge', 'region:lighthouse'];
    const arena = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === 'boss_white_elk');
    const p = st.player.position;
    p.x = arena.x + 400; p.z = arena.z; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
    tf.camAt(null);
    await new Promise((r) => setTimeout(r, 2500));
    return { ...(window as any).__tfB1.lairArt };
  }, [SHARED] as const);
  console.log('LAIR-ART-2 far', JSON.stringify({ far: far.far, farTris: far.farTris, ids: far.ids }));
  expect(far.far).toContain('boss_white_elk');
  expect(far.ids).not.toContain('boss_white_elk');
  expect(far.farTris).toBeLessThan(400);
  await browser.close();
});

test('LAIR-ART-3: Murk mist lingers in fog while asleep; a peace burst at the finish', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    tf.state.timeOfDay = 0.45;
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
  const frame = async (id: string, inside: boolean, weather: string) =>
    page.evaluate(async ([id, shared, inside, weather]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      st.weather = weather;
      if (st.combat) st.combat.bosses = [];
      const arena = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === id);
      const h = (await import(/* @vite-ignore */ shared + '/combat/lair-art-model.ts')).lairArt(arena).heart;
      const ox = h.x - arena.x;
      const oz = h.z - arena.z;
      const d = Math.hypot(ox, oz) || 1;
      const p = st.player.position;
      const k = inside ? 20 : 70;
      p.x = arena.x + (ox / d) * k; p.z = arena.z + (oz / d) * k; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
      const ex = h.x + (ox / d) * 17 + (oz / d) * 5;
      const ez = h.z + (oz / d) * 17 - (ox / d) * 5;
      tf.camAt([ex, tf.game.heightAt(ex, ez) + 4, ez], [h.x, tf.game.heightAt(h.x, h.z) + 2, h.z]);
      await new Promise((r) => setTimeout(r, 3000));
      return { ...(window as any).__tfB1.lairArt };
    }, [id, SHARED, inside, weather] as const);

  const m = await frame('boss_murk_guardian', false, 'fog');
  console.log('LAIR-ART-3 murk fog asleep', JSON.stringify({ awake: m.awake, fx: m.fx, mist: m.mist }));
  expect(m.awake).toBe('');
  expect(m.mist).toBeGreaterThan(0);
  expect(m.fx).toBeGreaterThan(0);
  await page.screenshot({ path: 'docs/shots/lair-murk-fog-956x440.png' });

  const e = await frame('boss_white_elk', true, 'clear');
  expect(e.awake).toContain('boss_white_elk');
  const b = await page.evaluate(async () => {
    const st = (window as any).__tf.state;
    const before = (window as any).__tfB1.lairArt.bursts;
    for (const x of st.combat.bosses) if (x.id === 'boss_white_elk') x.mode = 'calmed';
    await new Promise((r) => setTimeout(r, 900));
    return { before, ...(window as any).__tfB1.lairArt };
  });
  console.log('LAIR-ART-3 burst', JSON.stringify({ before: b.before, bursts: b.bursts, now: b.burstNow }));
  expect(b.bursts).toBe(b.before + 1);
  expect(b.burstNow).toBe('boss_white_elk');
  await page.screenshot({ path: 'docs/shots/lair-peace-burst-956x440.png' });
  await browser.close();
});

test('LAIR-ART-4: flowers grow in at the finish; a calmed lair glows softly at night; wet leaves in rain', async () => {
  test.setTimeout(300_000);
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.addStyleTag({ content: '#tf-region-card{display:none!important}' });
  await page.evaluate(() => {
    const tf = (window as any).__tf;
    document.getElementById('tutSkip')?.click();
    if (tf.state.story) tf.state.story.card = null;
    const keep = new Set<Element>();
    for (const c of document.querySelectorAll('canvas')) { if ((c as HTMLCanvasElement).width < 400) continue; let e: Element | null = c; while (e) { keep.add(e); e = e.parentElement; } }
    for (const e of document.querySelectorAll('body *')) if (!keep.has(e)) (e as HTMLElement).style.visibility = 'hidden';
  });
  const wake = async (id: string, weather: string, tod: number) =>
    page.evaluate(async ([id, shared, weather, tod]) => {
      const tf = (window as any).__tf;
      const st = tf.state;
      st.weather = weather;
      st.timeOfDay = tod;
      if (st.combat) st.combat.bosses = [];
      const arena = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === id);
      const h = (await import(/* @vite-ignore */ shared + '/combat/lair-art-model.ts')).lairArt(arena).heart;
      const ox = h.x - arena.x;
      const oz = h.z - arena.z;
      const d = Math.hypot(ox, oz) || 1;
      const p = st.player.position;
      p.x = arena.x + (ox / d) * 20; p.z = arena.z + (oz / d) * 20; p.y = tf.game.heightAt(p.x, p.z) + 0.1;
      const ex = h.x + (ox / d) * 12 + (oz / d) * 4;
      const ez = h.z + (oz / d) * 12 - (ox / d) * 4;
      tf.camAt([ex, tf.game.heightAt(ex, ez) + 3, ez], [h.x, tf.game.heightAt(h.x, h.z) + 0.8, h.z]);
      await new Promise((r) => setTimeout(r, 3000));
      return { ...(window as any).__tfB1.lairArt };
    }, [id, SHARED, weather, tod] as const);

  const w = await wake('boss_breakwood', 'rain', 0.45);
  console.log('LAIR-ART-4 rain', JSON.stringify({ awake: w.awake, wet: w.wet }));
  expect(w.awake).toContain('boss_breakwood');
  expect(w.wet).toBe(true);

  const e = await wake('boss_white_elk', 'clear', 0.9);
  expect(e.awake).toContain('boss_white_elk');
  const g = await page.evaluate(async () => {
    const st = (window as any).__tf.state;
    for (const x of st.combat.bosses) if (x.id === 'boss_white_elk') x.mode = 'calmed';
    st.combat.arenas = { ...(st.combat.arenas ?? {}), boss_white_elk: { wins: 1 } };
    await new Promise((r) => setTimeout(r, 1300));
    return { ...(window as any).__tfB1.lairArt };
  });
  console.log('LAIR-ART-4 grow', JSON.stringify({ grow: g.grow, burst: g.burstNow }));
  expect(g.grow).toBeGreaterThan(0);
  expect(g.grow).toBeLessThan(1);
  await page.screenshot({ path: 'docs/shots/lair-flowers-grow-956x440.png' });
  const n = await page.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 4500));
    return { ...(window as any).__tfB1.lairArt };
  });
  console.log('LAIR-ART-4 night idle', JSON.stringify({ idle: n.idle, awake: n.awake }));
  expect(n.idle).toContain('boss_white_elk');
  await page.screenshot({ path: 'docs/shots/lair-calm-night-956x440.png' });
  await browser.close();
});
