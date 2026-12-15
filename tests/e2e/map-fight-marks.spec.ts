/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import path from 'node:path';
import { launch, tap } from './helpers/touch';

const SHARED = '/@fs' + path.resolve('shared');

/**
 * MAP-FIGHT-MARKS (COMBAT): fresh fight sites (the ground marks of boss and mob blows) on the v2 world map and the round
 * minimap; the lair card says «Следы схватки · только что» / "Signs of a scuffle · just now" while its scars are fresh.
 * Marks are laid through the real marks layer (QA hook __tfB1.bossMarks.qa). 956x440 emulated touch.
 * Shots: docs/shots/map-fight-marks-{map,card,minimap}-956x440.png.
 */
test('fight sites on the world map and the minimap; the lair card tells a fresh scuffle', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const setup = await page.evaluate(async (shared) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    if (st.story) st.story.card = null;
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:ridge', 'region:lighthouse'];
    st.combat ??= {};
    st.combat.arenas = { ...(st.combat.arenas ?? {}), boss_white_elk: { wins: 1 } };
    const elk = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === 'boss_white_elk');
    await new Promise((r) => setTimeout(r, 2500)); // the layer refreshes the lair circles every 2 s
    const qa = (window as any).__tfB1.bossMarks.qa;
    const p = st.player.position;
    // a scar inside the White Elk's lair, and two mob scuffles near the hero (separate sites)
    const okLair = qa.lay('boss_white_elk', 'antler_sweep', elk.x + 6, elk.z + 4, 0.5);
    const okA = qa.layMob('touched_boar', p.x + 70, p.z + 25, 1);
    const okB = qa.layMob('touched_wolf', p.x - 55, p.z - 75, 2);
    const okC = qa.lay('boss_breakwood', 'stomp', p.x + 95, p.z - 60, 0);
    await new Promise((r) => setTimeout(r, 900));
    return { okLair, okA, okB, okC, scars: (window as any).__tfB1.bossMarks.scars, elk: [Math.round(elk.x), Math.round(elk.z)] };
  }, SHARED);
  console.log('MFM setup', JSON.stringify(setup));
  expect(setup.okLair && setup.okA && setup.okB && setup.okC).toBe(true);
  expect(setup.scars).toBeGreaterThanOrEqual(1);
  // the round minimap: the three sites near the hero (HUD on)
  await page.waitForTimeout(1200);
  const mini = await page.evaluate(() => (window as any).__tfB1.mapLairs.miniSites);
  // the minimap, cropped and enlarged (the HUD's round map is ~130 px on 956x440)
  const mb = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].find((x) => x.dataset.lairs !== undefined && (x as HTMLCanvasElement).width < 400)!; const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
  await page.screenshot({ path: 'docs/shots/map-fight-marks-minimap-956x440.png', clip: { x: Math.max(0, mb.x - 140), y: Math.max(0, mb.y - 10), width: Math.min(956, mb.width + 160), height: Math.min(440, mb.height + 60) }, scale: 'css' });
  console.log('MFM minimap', mini);
  expect(mini).toBe(3);
  // the world map
  await page.waitForFunction(() => getComputedStyle(document.getElementById('mapV2Open')!).display !== 'none', null, { timeout: 20_000 });
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1000);
  const m = await page.evaluate(() => ({ sites: (window as any).__tfB1.mapLairs.sites, at: (window as any).__tfB1.mapLairs.siteAt }));
  await page.screenshot({ path: 'docs/shots/map-fight-marks-map-956x440.png' });
  console.log('MFM map', JSON.stringify(m));
  expect(m.sites).toBeGreaterThanOrEqual(2); // the lair scar + the hero's area (sites a few metres apart can share a pixel)
  expect(m.at.some((s: number[]) => s[2] === 1)).toBe(true); // a boss site (amber)
  // tap the White Elk's lair: its card tells the fresh scuffle
  const pt = await page.evaluate(() => {
    const at = (window as any).__tfB1.mapLairs.at as Record<string, [number, number]>;
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    const [px, py] = at.boss_white_elk!;
    return { x: r.left + (px * r.width) / side, y: r.top + (py * r.height) / side };
  });
  await tap(cdp, pt);
  await page.waitForTimeout(500);
  const lines = await page.evaluate(() => (window as any).__tfB1.mapLairs.cardLines as string[]);
  await page.screenshot({ path: 'docs/shots/map-fight-marks-card-956x440.png' });
  console.log('MFM card', JSON.stringify(lines));
  expect(lines.some((l) => /Следы схватки · только что|Signs of a scuffle · just now/.test(l))).toBe(true);
  await browser.close();
});

/**
 * MAP-FIGHT-MARKS-2: an adult taps a fight site → its card (who struck, how long ago); a lair scar over 5 min old is a
 * grey site; a child's tap on a site walks there. Shot: docs/shots/map-fight-site-card-956x440.png.
 */
test('a fight site is tappable: adult card, grey when old, a child walks there', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  await page.evaluate(async (shared) => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    if (st.story) st.story.card = null;
    st.discovered = [...(st.discovered ?? []), 'region:forest', 'region:ridge', 'region:lighthouse'];
    const elk = (await import(/* @vite-ignore */ shared + '/combat/lair-marks.ts')).allLairs(st).find((a: any) => a.id === 'boss_white_elk');
    await new Promise((r) => setTimeout(r, 2500));
    const qa = (window as any).__tfB1.bossMarks.qa;
    const p = st.player.position;
    qa.lay('boss_white_elk', 'antler_sweep', elk.x + 5, elk.z, 0); // a scar in the Elk's lair …
    qa.ageAll(330); // … over 5 min old: a grey site
    qa.layMob('touched_boar', p.x - 150, p.z + 130, 1); // a fresh brown mob site
  }, SHARED);
  const openMap = async () => {
    const ob = (await page.locator('#mapV2Open').boundingBox())!;
    await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
    await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
    await page.waitForTimeout(1000);
    return page.evaluate(() => ({ sites: (window as any).__tfB1.mapLairs.siteAt as number[][], old: ((window as any).__tfB1.mapLairs.siteOld ?? []) as number[] }));
  };
  const sitePt = (i: number) => page.evaluate((i) => {
    const s = (window as any).__tfB1.mapLairs.siteAt[i] as number[];
    const c = document.getElementById('mapV2Canvas')!;
    const r = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: r.left + (s[0] * r.width) / side, y: r.top + (s[1] * r.height) / side };
  }, i);
  const m = await openMap();
  console.log('MFM2 sites', JSON.stringify(m));
  expect(m.sites.length).toBe(2);
  const boar = m.sites.findIndex((q) => q[2] === 0);
  const scar = m.sites.findIndex((q) => q[2] === 1);
  expect(m.old[scar], 'the lair scar over 5 min old is grey').toBe(1);
  expect(m.old[boar], 'the fresh scuffle is not').toBe(0);
  // the boar's site: an adult's tap → its card
  await tap(cdp, await sitePt(boar));
  await page.waitForTimeout(500);
  const card = await page.evaluate(() => ({ lines: (window as any).__tfB1.mapLairs.siteCard, tap: (window as any).__tfB1.mapLairs.siteTap }));
  await page.screenshot({ path: 'docs/shots/map-fight-site-card-956x440.png' });
  console.log('MFM2 card', JSON.stringify(card));
  expect(card.tap).toBe('card:touched_boar');
  expect(card.lines[0]).toMatch(/Тронутый кабан|Touched boar/);
  expect(card.lines[1]).toMatch(/Следы схватки · только что|Signs of a scuffle · just now/);
  // a child's tap on the same site walks there
  await page.evaluate(() => { const tf = (window as any).__tf; tf.command({ type: 'setChildMode', on: true }); (document.getElementById('mapV2Close') as HTMLElement | null)?.click(); });
  await page.waitForTimeout(800);
  const k = await page.evaluate(() => ({ hidden: (document.getElementById('mapV2') as HTMLElement).hidden }));
  if (k.hidden) await openMap();
  else await page.waitForTimeout(800);
  const kidSites = await page.evaluate(() => (window as any).__tfB1.mapLairs.siteAt as number[][]);
  console.log('MFM2 kid sites', JSON.stringify(kidSites));
  const kb = kidSites.findIndex((q) => q[2] === 0);
  expect(kb).toBeGreaterThanOrEqual(0);
  await tap(cdp, await sitePt(kb));
  await page.waitForTimeout(600);
  const walk = await page.evaluate(() => ({ tap: (window as any).__tfB1.mapLairs.siteTap, to: document.getElementById('mapV2Canvas')!.dataset.tap ?? '' }));
  console.log('MFM2 kid walk', JSON.stringify(walk));
  expect(walk.tap).toBe('walk:touched_boar');
  expect(walk.to).not.toBe('');
  await browser.close();
});

/**
 * FIGHT-OUTCOME: a touched boar charges the hero (a real blow: its step into 'attack'), then the hero calms it; the
 * fight site on the map gets a green tick and its card says «Calmed ✓» and «Met by: You».
 * Shot: docs/shots/map-fight-outcome-956x440.png.
 */
test('a calmed fight: tick on the site, card tells the outcome and who met it', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    if (st.story) st.story.card = null;
    await new Promise((res) => setTimeout(res, 1500));
    const p = st.player.position;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    st.combat.bosses = [];
    const x = p.x + 60, z = p.z - 40;
    p.x = x - 6; p.z = z; p.y = tf.heightAt(p.x, p.z) + 0.5; // the hero right by it (a target in sight)
    const m: any = { uid: 'e2e-fo-boar', id: 'touched_boar', x, y: tf.heightAt(x, z), z, yaw: -Math.PI / 2, mode: 'telegraph', t: 0, bar: 50, barMax: 50, target: st.activeId, home: { x, z }, aim: { x, z, yaw: -Math.PI / 2 } };
    st.combat.mobs = [m];
    await new Promise((res) => setTimeout(res, 300));
    Object.assign(m, { mode: 'attack', t: 0, x, z, aim: { x, z, yaw: -Math.PI / 2 } });
    await new Promise((res) => setTimeout(res, 400));
    const laid = (window as any).__tfB1.bossMarks.mob;
    // calmed (Family): the bar is empty, it stands calm
    const live = st.combat.mobs.find((q: any) => q.uid === 'e2e-fo-boar') ?? m;
    if (!st.combat.mobs.includes(live)) st.combat.mobs.push(live);
    Object.assign(live, { mode: 'calmed', t: 0, bar: 0 });
    await new Promise((res) => setTimeout(res, 1200));
    p.x = x - 150; p.z = z + 60; p.y = tf.heightAt(p.x, p.z) + 0.5; // walk off so the site has its own map pixel
    return { laid };
  });
  console.log('FO setup', JSON.stringify(r));
  expect(r.laid).toBeGreaterThanOrEqual(1);
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1000);
  const pt = await page.evaluate(() => {
    const sites = (window as any).__tfB1.mapLairs.siteAt as number[][];
    const s = sites.find((q) => q[2] === 0)!;
    const c = document.getElementById('mapV2Canvas')!;
    const rr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: rr.left + (s[0] * rr.width) / side, y: rr.top + (s[1] * rr.height) / side };
  });
  await tap(cdp, pt);
  await page.waitForTimeout(500);
  const lines = await page.evaluate(() => (window as any).__tfB1.mapLairs.siteCard as string[]);
  await page.screenshot({ path: 'docs/shots/map-fight-outcome-956x440.png' });
  console.log('FO card', JSON.stringify(lines));
  expect(lines[0]).toMatch(/Тронутый кабан|Touched boar/);
  expect(lines).toContainEqual(expect.stringMatching(/Успокоен ✓|Calmed ✓/));
  expect(lines).toContainEqual(expect.stringMatching(/Встреча: Вы|Met by: You/));
  await browser.close();
});

/**
 * FIGHT-COLORS: two fight sites on the v2 map — one the hero met (blue ring; its wolf is still nearby → an amber
 * pulse), one another member met (their own colour) — and the hero's card shows the coloured dot after «Met by».
 * Shot: docs/shots/map-fight-colors-956x440.png.
 */
test('fight sites ringed in the member colour; an unfinished fight pulses', async () => {
  test.setTimeout(300_000);
  const { browser, page, cdp } = await launch({ width: 956, height: 440 }, '?world=2');
  const r = await page.evaluate(async () => {
    const tf = (window as any).__tf;
    const st = tf.state;
    document.getElementById('tutSkip')?.click();
    if (st.story) st.story.card = null;
    await new Promise((res) => setTimeout(res, 2500));
    const qa = (window as any).__tfB1.bossMarks.qa;
    const p = st.player.position;
    st.combat ??= { mobs: [], rest: {}, rng: 1, seq: 1, spawnT: 0 };
    // the hero's fight: a touched wolf that is still around (idle, far from everyone)
    const wx = p.x + 140, wz = p.z - 110;
    st.combat.mobs = [{ uid: 'e2e-fc-wolf', id: 'touched_wolf', x: wx + 8, y: tf.heightAt(wx + 8, wz), z: wz, yaw: 0, mode: 'idle', t: 0, bar: 60, barMax: 60, target: null, home: { x: wx + 8, z: wz } }];
    qa.layMob('touched_wolf', wx, wz, 0, 'e2e-fc-wolf', st.activeId);
    // another member's fight (no live creature: it went away)
    qa.layMob('touched_boar', p.x - 150, p.z + 120, 1, 'e2e-fc-boar', 'e2e-kid');
    await new Promise((res) => setTimeout(res, 1200));
    return { hero: st.players?.[st.activeId]?.char ?? null };
  });
  console.log('FC setup', JSON.stringify(r));
  const ob = (await page.locator('#mapV2Open').boundingBox())!;
  await tap(cdp, { x: ob.x + ob.width / 2, y: ob.y + ob.height / 2 });
  await page.waitForFunction(() => !(document.getElementById('mapV2') as HTMLElement).hidden, null, { timeout: 10_000 });
  await page.waitForTimeout(1200);
  const m = await page.evaluate(() => { const s = (window as any).__tfB1.mapLairs; return { at: s.siteAt, ring: s.siteRing, pulse: s.sitePulse }; });
  console.log('FC map', JSON.stringify(m));
  expect(m.at.length).toBe(2);
  expect(new Set(m.ring).size, 'two members, two colours').toBe(2);
  expect(m.ring.every((c: string) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
  expect([...m.pulse].sort()).toEqual([0, 1]); // only the wolf's (still nearby) pulses
  const wolf = m.pulse.indexOf(1);
  const pt = await page.evaluate((i) => {
    const s = (window as any).__tfB1.mapLairs.siteAt[i] as number[];
    const c = document.getElementById('mapV2Canvas')!;
    const rr = c.getBoundingClientRect();
    const side = Math.max(200, Math.min(window.innerHeight - 28, window.innerWidth - 28));
    return { x: rr.left + (s[0] * rr.width) / side, y: rr.top + (s[1] * rr.height) / side };
  }, wolf);
  await page.evaluate(() => { (window as any).__tfB1.mapLairs.cardMs = 20000; }); // SwiftShader frames are slow: hold the card for the shot
  await tap(cdp, pt);
  await page.waitForTimeout(600);
  const cardPx = await page.evaluate(() => { const c = document.getElementById('mapV2Canvas') as HTMLCanvasElement; const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] >= 250 && d[k + 1] >= 243 && d[k + 2] >= 224 && d[k + 2] <= 234) n++; return n; });
  const lines = await page.evaluate(() => (window as any).__tfB1.mapLairs.siteCard as string[]);
  await page.screenshot({ path: 'docs/shots/map-fight-colors-956x440.png' });
  console.log('FC card', JSON.stringify(lines), 'card px', cardPx);
  expect(cardPx, 'the card is really on the canvas').toBeGreaterThan(3000);
  expect(lines).toContainEqual(expect.stringMatching(/Ещё где-то рядом!|Still nearby!/));
  expect(lines).toContainEqual(expect.stringMatching(/Встреча: Вы|Met by: You/));
  await browser.close();
});
