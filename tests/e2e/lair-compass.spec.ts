/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import { launch, tap } from './helpers/touch';

/**
 * LAIR-COMPASS (COMBAT): after rain the world map shows the walking bosses' trails back to their lairs; an unknown lair's
 * trail shows once the hero stands on it (a «?» at its end); an awake known lair beyond the minimap range sits on the
 * minimap rim at its bearing with its distance. 956x440 emulated touch.
 * Shots: docs/shots/lair-trails-map-956x440.png, lair-trails-found-956x440.png, lair-rim-minimap-956x440.png.
 */
async function openMap(page: any, cdp: any) {
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
}

test('boss trails after rain on the world map; an unknown trail found by walking on it', async () => {
  test.setTimeout(300_000);
  const SHARED = '/@fs' + (await import('node:path')).resolve('shared');
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const setup = await page.evaluate(async (shared) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    // the forest is not reached yet (walking in would reach it: hold it back for this part)
    (window as any).__lcHold = true;
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = 0.45; if ((window as any).__lcHold) st.discovered = (st.discovered ?? []).filter((d: string) => d !== 'region:forest'); }, 20);
    const lt = (window as any).__tfB1.lairTrails;
    lt.qaWet = 0; // dry first
    await new Promise((r) => setTimeout(r, 600));
    const dry = { mini: lt.mini };
    // an unknown walking lair: stand on its trail
    const lm = await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts');
    const tm = await import(/* @vite-ignore */ shared + '/combat/lair-trails.ts');
    const a = lm.allLairs(st).find((x: any) => x.id === 'boss_breakwood');
    const tr = tm.lairTrail(a, lt.rainNo);
    const p = st.player.position;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const q = tr[3];
    p.x = q.x; p.z = q.z; p.y = tf.heightAt(p.x, p.z) + 0.5;
    lt.qaWet = 0.8;
    await new Promise((r) => setTimeout(r, 1200));
    return { dry, found: lt.found, mini: lt.mini, known: lm.lairMarks(st).map((m: any) => m.id) };
  }, SHARED);
  console.log('LC found', JSON.stringify(setup));
  expect(setup.dry.mini).toBe(0);
  expect(setup.known).not.toContain('boss_breakwood');
  expect(setup.found).toContain('boss_breakwood');
  expect(setup.mini).toBeGreaterThanOrEqual(1);
  await openMap(page, cdp);
  const found = await page.evaluate(() => { const t = (window as any).__tfB1.lairTrails; return { map: t.map, prints: t.prints, unknown: t.unknown, line: t.line }; });
  await page.screenshot({ path: 'docs/shots/lair-trails-found-956x440.png' });
  console.log('LC found map', JSON.stringify(found));
  expect(found.unknown).toBe(1);
  expect(found.prints).toBeGreaterThan(10);

  // the regions are reached: every walking lair's trail shows
  await page.evaluate(async () => {
    const st = (window as any).__tf.state;
    (window as any).__lcHold = false;
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:meadow', 'region:lake', 'region:ridge', 'region:lighthouse'];
    await new Promise((r) => setTimeout(r, 1200));
  });
  const all = await page.evaluate(() => { const t = (window as any).__tfB1.lairTrails; return { map: t.map, prints: t.prints, unknown: t.unknown, line: t.line }; });
  await page.screenshot({ path: 'docs/shots/lair-trails-map-956x440.png' });
  console.log('LC all', JSON.stringify(all));
  expect(all.map).toBeGreaterThanOrEqual(2);
  expect(all.unknown).toBe(0);
  expect(all.line).toMatch(/lead to its lair|ведут к логову/);
  await browser.close();
});

test('an awake known lair beyond the minimap range sits on the rim', async () => {
  test.setTimeout(300_000);
  const SHARED = '/@fs' + (await import('node:path')).resolve('shared');
  const { browser, page } = await launch({ width: 956, height: 440 }, '?world=2');
  page.on('pageerror', (e: any) => console.log('PAGEERR', String(e.stack).slice(0, 600)));
  page.on('console', (m: any) => { if (m.type() === 'error') console.log('CERR', m.text().slice(0, 300)); });
  const r = await page.evaluate(async (shared) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    setInterval(() => { if (st.story) st.story.card = null; st.timeOfDay = 0.45; }, 50);
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:meadow', 'region:lake', 'region:ridge', 'region:lighthouse'];
    const lm = await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts');
    const a = lm.allLairs(st).find((x: any) => x.id === 'boss_breakwood');
    const p = st.player.position;
    st.player.mounted = false;
    for (const h of st.horses) h.mounted = false;
    const far = Math.max(320, (window as any).__tfB1.lairTrails.range * 1.4);
    p.x = a.x + far; p.z = a.z + 40; p.y = tf.heightAt(p.x, p.z) + 0.5;
    st.combat ??= {};
    const boss = { uid: 'e2e-lc-bw', id: 'boss_breakwood', x: a.x, y: tf.heightAt(a.x, a.z), z: a.z, yaw: 0, mode: 'idle', t: 0, bar: 100, barMax: 100, phase: 1, next: 0, cur: null, home: { x: a.x, z: a.z }, hits: 0 };
    setInterval(() => { st.combat.bosses ??= []; if (!st.combat.bosses.some((b: any) => b.id === 'boss_breakwood')) st.combat.bosses.push(boss); }, 50);
    await new Promise((r) => setTimeout(r, 1500));
    const t = (window as any).__tfB1.lairTrails;
    const me = st.player.position; return { me: [Math.round(me.x), Math.round(me.z)], lair: [Math.round(a.x), Math.round(a.z)], marks: lm.lairMarks(st).map((m: any) => m.id + ":" + m.state).join(","), rim: t.rim, range: t.range, state: lm.lairMarks(st).find((m: any) => m.id === 'boss_breakwood')?.state };
  }, SHARED);
  console.log('LC rim', JSON.stringify(r));
  expect(r.state).toBe('awake');
  expect(r.rim.length).toBe(1);
  expect(r.rim[0][0]).toBe('boss_breakwood');
  expect(r.rim[0][3]).toBeGreaterThan(200);
  const mb = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((x) => x.dataset.lairs !== undefined && (x as HTMLCanvasElement).width < 400)!; const b = c.getBoundingClientRect(); return { x: b.left, y: b.top, width: b.width, height: b.height }; });
  await page.screenshot({ path: 'docs/shots/lair-rim-minimap-956x440.png', clip: { x: Math.max(0, mb.x - 140), y: Math.max(0, mb.y - 10), width: Math.min(956, mb.width + 160), height: Math.min(440, mb.height + 60) }, scale: 'css' });
  await browser.close();
});
